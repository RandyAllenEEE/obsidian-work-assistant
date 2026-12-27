/** @jest-environment jsdom */
jest.mock("obsidian", () => ({ requestUrl: jest.fn() }));
import { TextEncoder } from "node:util";
import type { HttpRequest } from "../services/caldav/caldav/httpClient";
import { CalDAVClientDirect } from "../services/caldav/caldav/calDAVClientDirect";
import { VTODOMapper } from "../services/caldav/caldav/vtodoMapper";

const report = (records: string) =>
  '<d:multistatus xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav">' + records + '</d:multistatus>';
const record = '<d:response><d:href>/cal/task.ics</d:href><d:propstat><d:prop>' +
  '<d:getetag>&quot;abc&quot;</d:getetag><c:calendar-data content-type="text/calendar">' +
  'BEGIN:VCALENDAR&#xA;BEGIN:VTODO&#xA;UID:abc&#xA;SUMMARY:Task&#xA;END:VTODO&#xA;END:VCALENDAR' +
  '</c:calendar-data></d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>';
const parse = (xml: string) => CalDAVClientDirect.parseVTODOsFromXML(xml, "https://example.test/");

test("native XML parser handles attributes, entities and CDATA without double-decoding", () => {
  const [task] = parse(report(record));
  expect(task.url).toBe("https://example.test/cal/task.ics");
  expect(task.etag).toBe("abc");
  expect(task.data).toContain("UID:abc\nSUMMARY:Task");
  const cdata = record.replace(/BEGIN:VCALENDAR.*END:VCALENDAR/, "<![CDATA[" + task.data.replace("Task", "A &amp; B") + "]]>");
  expect(parse(report(cdata))[0].data).toContain("A &amp; B");
  expect(parse(report(""))).toEqual([]);
});

test.each(["<html/>", report(record).slice(0, -5), report(record + record.replace("200 OK", "404 Not Found")),
  report(record + "<d:response/>")])("rejects incomplete responses as a unit", xml => {
  expect(() => parse(xml)).toThrow();
});

test("completion retains alarms and their fields without using their metadata", () => {
  const mapper = new VTODOMapper();
  const alarm = "BEGIN:VALARM\r\nUID:alarm\r\nDESCRIPTION:alarm\r\nSTATUS:keep\r\nEND:VALARM";
  const data = "BEGIN:VTODO\r\nUID:user\r\nSUMMARY;LANGUAGE=zh:提交:作业\r\n" + alarm + "\r\nEND:VTODO";
  const task = mapper.vtodoToTask({ data, url: "https://example.test" });
  expect(task.title).toBe("提交:作业");
  expect(task.body).toBe("");
  expect(mapper.completeVTODO(data, "2026-12-28")).toContain(alarm);
});

test("discovery honors namespaces, encoded hrefs, CDATA and relative calendar paths", () => {
  const xml = report('<d:response xmlns:z="urn:ietf:params:xml:ns:caldav"><d:href>work/</d:href>' +
    '<d:propstat><d:prop><d:resourcetype><z:calendar/></d:resourcetype>' +
    '<d:displayname><![CDATA[R&D]]></d:displayname><z:comp name="VTODO"/>' +
    '<z:calendar-home-set><d:href>/a&amp;b/</d:href></z:calendar-home-set></d:prop></d:propstat></d:response>');
  expect(CalDAVClientDirect.parseHrefForProperty(xml, "calendar-home-set")).toBe("/a&b/");
  expect(CalDAVClientDirect.parseCalendarsFromXML(xml, "https://example.test/home/")).toEqual([
    { displayName: "R&D", url: "https://example.test/home/work/", supportsVTODO: true },
  ]);
  expect(() => parse(report(record.replace("/cal/task.ics", "https://other.test/a.ics")))).toThrow();
});

function server() {
  Object.assign(globalThis, { TextEncoder });
  const prop = (value: string, path: string) => report(
    "<d:response><d:href>" + path + "</d:href><d:propstat><d:prop>" + value +
    "</d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>");
  const respond = (text: string, status = 207) => ({ text, status, headers: {} });
  const request = jest.fn(async (_request: HttpRequest) => respond("", 204))
    .mockResolvedValueOnce(respond(prop("<d:current-user-principal><d:href>/user/</d:href></d:current-user-principal>", "/")))
    .mockResolvedValueOnce(respond(prop("<c:calendar-home-set><d:href>/home/</d:href></c:calendar-home-set>", "/user/")))
    .mockResolvedValueOnce(respond(prop("<d:resourcetype><c:calendar/></d:resourcetype>" +
      '<d:displayname>工作</d:displayname><c:supported-calendar-component-set><c:comp name="VTODO"/>' +
      "</c:supported-calendar-component-set>", "work/")));
  const client = new CalDAVClientDirect({
    serverUrl: "https://example.test/dav/", username: "测试", password: "demo", calendarName: "工作",
  }, { request });
  return { client, request, respond };
}

test("discovers a task calendar, fetches and conditionally updates or creates without blind retries", async () => {
  const { client, request, respond } = server();
  request.mockResolvedValueOnce(respond(report(record.replace("/cal/task.ics", "task.ics"))));
  await client.connect();
  await client.connect();
  const [task] = await client.fetchVTODOs();
  const updated = new VTODOMapper().completeVTODO(task.data, "2026-12-28");
  await client.updateVTODO(task, updated);
  await client.createVTODO(task.data, "new");
  const calls = request.mock.calls.map(([call]) => call);
  expect(calls.map(call => [call.method, new URL(call.url).pathname])).toEqual([
    ["PROPFIND", "/.well-known/caldav"], ["PROPFIND", "/user/"], ["PROPFIND", "/home/"],
    ["REPORT", "/home/work/"], ["PUT", "/home/work/task.ics"], ["PUT", "/home/work/new.ics"],
  ]);
  expect(calls[4].body).toContain("STATUS:COMPLETED");
  expect(calls[4].headers["If-Match"]).toBe('"abc"');
  expect(calls[5].headers["If-None-Match"]).toBe("*");
  request.mockResolvedValueOnce(respond("", 412));
  await expect(client.updateVTODO(task, updated)).rejects.toThrow("412");
  expect(request).toHaveBeenCalledTimes(7);
});

test.each([404, 410])("a missing calendar (%s) invalidates discovery instead of returning zero tasks", async status => {
  const { client, request, respond } = server();
  await client.connect();
  request.mockResolvedValueOnce(respond("", status));
  await expect(client.fetchVTODOs()).rejects.toThrow(String(status));
  expect(client.isConnected()).toBe(false);
  await expect(client.fetchVTODOs()).rejects.toThrow("Not connected");
  expect(request).toHaveBeenCalledTimes(4);
});
