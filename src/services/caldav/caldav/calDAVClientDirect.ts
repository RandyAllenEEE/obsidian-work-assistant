import type { CalendarObject } from './vtodoMapper';
import { ObsidianHttpClient, type HttpClient } from './httpClient';
import { PROPFIND_PRINCIPAL, PROPFIND_CALENDAR_HOME, PROPFIND_CALENDARS, REPORT_VTODOS } from './templates';

export interface CalDAVConnectionConfig {
  serverUrl: string;
  username: string;
  password: string;
  calendarName: string;
}

/**
 * Interface for CalDAV client operations used by adapters.
 */
export interface CalDAVClient {
  connect(): Promise<void>;
  fetchVTODOs(): Promise<CalendarObject[]>;
  createVTODO(vtodoData: string, uid: string): Promise<void>;
  updateVTODO(vtodo: { data: string; url: string; etag?: string }, newData: string): Promise<void>;
}

/**
 * Direct CalDAV client implementation.
 * Uses an HttpClient abstraction so the transport layer can be swapped
 * (ObsidianHttpClient in production, FetchHttpClient in E2E tests).
 */
export class CalDAVClientDirect implements CalDAVClient {
  private config: CalDAVConnectionConfig;
  private calendarUrl: string | null = null;
  private authHeader: string;
  private httpClient: HttpClient;

  constructor(config: CalDAVConnectionConfig, httpClient?: HttpClient) {
    this.config = config;
    this.httpClient = httpClient ?? new ObsidianHttpClient();

    const credentials = new TextEncoder().encode(`${config.username}:${config.password}`);
    let binaryCredentials = '';
    credentials.forEach((byte) => { binaryCredentials += String.fromCharCode(byte); });
    this.authHeader = 'Basic ' + btoa(binaryCredentials);
  }

  /**
   * Connect to CalDAV server and find the calendar
   */
  async connect(): Promise<void> {
    if (this.calendarUrl) return;
    try {
      // Step 1: Discover calendar home URL
      const homeUrl = await this.discoverCalendarHome();

      // Step 2: Find calendars
      const calendars = await this.findCalendars(homeUrl);

      // Step 3: Find our specific calendar
      const namedCalendars = calendars.filter(c => c.displayName === this.config.calendarName);
      const calendar = namedCalendars.find(c => c.supportsVTODO);
      if (!calendar) {
        if (namedCalendars.length > 0) {
          throw new Error(`Calendar '${this.config.calendarName}' does not support VTODO tasks`);
        }
        throw new Error(`Calendar '${this.config.calendarName}' not found. Available: ${calendars.map(c => c.displayName).join(', ')}`);
      }

      this.calendarUrl = calendar.url;

    } catch (error) {
      console.error('[CalDAV] Connection failed:', error);
      throw error;
    }
  }

  /**
   * Discover the calendar home URL using well-known or PROPFIND
   */
  private async discoverCalendarHome(): Promise<string> {
    // Try well-known CalDAV endpoint first (RFC 6764)
    const baseUrl = new URL(this.config.serverUrl);
    const wellKnownUrl = `${baseUrl.protocol}//${baseUrl.host}/.well-known/caldav`;

    try {
      const wellKnownResponse = await this.httpClient.request({
        url: wellKnownUrl,
        method: 'PROPFIND',
        headers: {
          'Authorization': this.authHeader,
          'Content-Type': 'application/xml; charset=utf-8',
          'Depth': '0'
        },
        body: PROPFIND_PRINCIPAL,
        throw: false
      });

      // If well-known works, discover from there
      if (wellKnownResponse.status === 207) {
        return await this.discoverFromPrincipal(wellKnownResponse.text, wellKnownUrl);
      }
    } catch {
      // Well-known not supported, fall back to direct PROPFIND
    }

    // Fall back to direct PROPFIND on server URL
    const response = await this.httpClient.request({
      url: this.config.serverUrl,
      method: 'PROPFIND',
      headers: {
        'Authorization': this.authHeader,
        'Content-Type': 'application/xml; charset=utf-8',
        'Depth': '0'
      },
      body: PROPFIND_PRINCIPAL,
      throw: false
    });

    if (response.status !== 207) {
      throw new Error(`PROPFIND failed: ${response.status} ${response.text.substring(0, 500)}`);
    }

    return await this.discoverFromPrincipal(response.text, this.config.serverUrl);
  }

  /**
   * Discover calendar home from principal URL
   */
  private async discoverFromPrincipal(propfindResponse: string, contextUrl: string): Promise<string> {
    const principalHref = CalDAVClientDirect.parseHrefForProperty(propfindResponse, 'current-user-principal');
    if (!principalHref) {
      throw new Error('Could not find current-user-principal in response');
    }

    const principalUrl = CalDAVClientDirect.resourceUrl(principalHref, contextUrl);

    // Now get calendar-home-set from principal
    const calendarHomeResponse = await this.httpClient.request({
      url: principalUrl,
      method: 'PROPFIND',
      headers: {
        'Authorization': this.authHeader,
        'Content-Type': 'application/xml; charset=utf-8',
        'Depth': '0'
      },
      body: PROPFIND_CALENDAR_HOME,
      throw: false
    });

    if (calendarHomeResponse.status !== 207) {
      throw new Error(`Failed to get calendar-home-set: ${calendarHomeResponse.status}`);
    }

    const homeHref = CalDAVClientDirect.parseHrefForProperty(calendarHomeResponse.text, 'calendar-home-set');
    if (!homeHref) {
      throw new Error('Could not find calendar-home-set in principal response');
    }

    return CalDAVClientDirect.resourceUrl(homeHref, principalUrl);
  }

  private static resourceUrl(href: string, baseUrl: string): string {
    const base = new URL(baseUrl);
    const target = new URL(href, base);
    // Never forward the configured Authorization header to another origin
    // supplied by a DAV response.
    if (target.origin !== base.origin || target.username || target.password) {
      throw new Error("Unexpected CalDAV resource origin");
    }
    return target.href;
  }

  private static multistatus(xml: string): Element {
    if (/<!DOCTYPE/i.test(xml)) throw new Error("Unexpected CalDAV document type");
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    const root = doc.documentElement;
    if (root.localName !== "multistatus" || root.namespaceURI !== "DAV:"
        || doc.getElementsByTagNameNS("*", "parsererror").length
        || Array.from(root.childNodes).some(node => node.nodeType === 3 && node.textContent.trim())) {
      throw new Error("Invalid CalDAV multistatus");
    }
    return root;
  }

  static parseHrefForProperty(xmlText: string, property: string): string | null {
    const root = this.multistatus(xmlText);
    const ns = property === "calendar-home-set" ? "urn:ietf:params:xml:ns:caldav" : "DAV:";
    const element = root.getElementsByTagNameNS(ns, property)[0];
    return element?.getElementsByTagNameNS("DAV:", "href")[0]?.textContent.trim() || null;
  }

  static parseCalendarsFromXML(xmlText: string, baseServerUrl: string): Array<{ url: string; displayName: string; supportsVTODO: boolean }> {
    const calendars: Array<{ url: string; displayName: string; supportsVTODO: boolean }> = [];
    const ns = "urn:ietf:params:xml:ns:caldav";
    const root = this.multistatus(xmlText);
    for (const response of Array.from(root.getElementsByTagNameNS("DAV:", "response"))) {
      if (!response.getElementsByTagNameNS(ns, "calendar").length) continue;
      const href = Array.from(response.children).find(el => el.namespaceURI === "DAV:" && el.localName === "href")?.textContent.trim();
      if (!href) continue;
      const url = this.resourceUrl(href, baseServerUrl);
      const displayName = response.getElementsByTagNameNS("DAV:", "displayname")[0]?.textContent.trim() || url;
      const supportsVTODO = Array.from(response.getElementsByTagNameNS(ns, "comp"))
        .some(comp => comp.getAttribute("name")?.toUpperCase() === "VTODO");
      calendars.push({ url, displayName, supportsVTODO });
    }
    return calendars;
  }

  /**
   * Find all calendars in the calendar home
   */
  private async findCalendars(homeUrl: string): Promise<Array<{ url: string; displayName: string; supportsVTODO: boolean }>> {
    const response = await this.httpClient.request({
      url: homeUrl,
      method: 'PROPFIND',
      headers: {
        'Authorization': this.authHeader,
        'Content-Type': 'application/xml; charset=utf-8',
        'Depth': '1'
      },
      body: PROPFIND_CALENDARS,
      throw: false
    });

    if (response.status !== 207) {
      throw new Error(`PROPFIND calendars failed: ${response.status}`);
    }

    return CalDAVClientDirect.parseCalendarsFromXML(response.text, homeUrl);
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.calendarUrl !== null;
  }

  /**
   * Parse VTODOs from calendar-query XML response (static for testing)
   */
  static parseVTODOsFromXML(xmlText: string, baseServerUrl: string): CalendarObject[] {
    // A missing record retires its local link. Only a complete REPORT may
    // reach the coordinator, including an explicitly empty multistatus.
    const root = this.multistatus(xmlText);
    const objects: CalendarObject[] = [];
    for (const response of Array.from(root.children)) {
      if (response.localName === "responsedescription") continue;
      if (response.localName !== "response" || response.namespaceURI !== "DAV:") {
        throw new Error("Unexpected CalDAV response element");
      }
      for (const status of Array.from(response.getElementsByTagNameNS("DAV:", "status"))) {
        if (!/^HTTP\/\S+\s+2\d\d\b/i.test(status.textContent.trim())) {
          throw new Error("Incomplete CalDAV response");
        }
      }
      const href = response.getElementsByTagNameNS("DAV:", "href")[0]?.textContent.trim();
      const calendars = response.getElementsByTagNameNS("urn:ietf:params:xml:ns:caldav", "calendar-data");
      const data = calendars[0]?.textContent.trim();
      if (!href || calendars.length !== 1 || !data || !/^BEGIN:VTODO\r?$/im.test(data)
          || !/^END:VTODO\r?$/im.test(data)) throw new Error("Incomplete CalDAV record");
      const url = this.resourceUrl(href, baseServerUrl);
      const etag = response.getElementsByTagNameNS("DAV:", "getetag")[0]?.textContent.trim().replace(/^"|"$/g, "");
      objects.push({ data, url, etag });
    }
    return objects;
  }

  /**
   * Fetch all VTODOs from the calendar
   */
  async fetchVTODOs(): Promise<CalendarObject[]> {
    if (!this.calendarUrl) {
      throw new Error('Not connected to calendar server');
    }

    // REPORT query to get all VTODOs
    const response = await this.httpClient.request({
      url: this.calendarUrl,
      method: 'REPORT',
      headers: {
        'Authorization': this.authHeader,
        'Content-Type': 'application/xml; charset=utf-8',
        'Depth': '1'
      },
      body: REPORT_VTODOS,
      throw: false
    });

    if (response.status !== 207) {
      if (response.status === 404 || response.status === 410) {
        this.calendarUrl = null;
      }
      throw new Error(`REPORT VTODOs failed: ${response.status}`);
    }

    return CalDAVClientDirect.parseVTODOsFromXML(response.text, this.calendarUrl);
  }

  /**
   * Create a new VTODO
   */
  async createVTODO(vtodoData: string, uid: string): Promise<void> {
    if (!this.calendarUrl) {
      throw new Error('Not connected to calendar server');
    }

    const filename = `${uid}.ics`;
    const url = `${this.calendarUrl.replace(/\/+$/, '')}/${filename}`;

    const response = await this.httpClient.request({
      url,
      method: 'PUT',
      headers: {
        'Authorization': this.authHeader,
        'Content-Type': 'text/calendar; charset=utf-8',
        'If-None-Match': '*' // Only create if doesn't exist
      },
      body: vtodoData,
      throw: false
    });

    if (response.status !== 201 && response.status !== 204) {
      throw new Error(`Create VTODO failed: ${response.status} ${response.text}`);
    }

  }

  /**
   * Update an existing VTODO
   */
  async updateVTODO(vtodo: { data: string; url: string; etag?: string }, newData: string): Promise<void> {
    const headers: Record<string, string> = {
      'Authorization': this.authHeader,
      'Content-Type': 'text/calendar; charset=utf-8'
    };

    // Use etag for optimistic concurrency if available
    if (vtodo.etag) {
      headers['If-Match'] = `"${vtodo.etag}"`;
    }

    const response = await this.httpClient.request({
      url: vtodo.url,
      method: 'PUT',
      headers,
      body: newData,
      throw: false
    });

    if (response.status !== 200 && response.status !== 201 && response.status !== 204) {
      throw new Error(`Update VTODO failed: ${response.status}`);
    }

  }

  /**
   * Test connection
   */
  async testConnection(): Promise<{ success: boolean; message: string }> {
    try {
      await this.connect();
      return {
        success: true,
        message: `Successfully connected to calendar '${this.config.calendarName}'`
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

}
