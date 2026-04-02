export type LeadStatus = "complete" | "partial";

export type Lead = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  website: string | null;
  address: string | null;
  sourceUrl: string | null;
  sourceLabel: string;
  status: LeadStatus;
};

export type LeadFilterContext = {
  niche: string;
  region: string;
  query: string;
};

export type ExportLead = Lead & {
  filters: LeadFilterContext[];
};

export type SearchRequest = {
  niche: string;
  region: string;
  pages: number;
};

export type SearchResponse = {
  leads: Lead[];
  meta: {
    requestedPages: number;
    grantedPages: number;
    query: string;
    note?: string;
  };
};

export type SearchLogRecord = {
  id: string;
  niche: string;
  region: string;
  requestedPages: number;
  grantedPages: number;
  leadCount: number;
  createdAt: string;
};

export type Database = {
  searchLogs: SearchLogRecord[];
};
