/** @jest-environment jsdom */
jest.mock("obsidian", () => ({ requestUrl: jest.fn() }));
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
