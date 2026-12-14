export interface Lead {
  id: string;
  clientName: string;
  clientPhone: string;
  city: string;
  profession: string;
  status: string;
  jobClosed: boolean | null;
  jobClosedAt: string | null;
  createdAt: string;
}

export interface Call {
  id: string;
  callerPhone: string;
  destinationPhone: string;
  duration: number;
  status: string;
  recordingUrl: string | null;
  type: "PHONE" | "WHATSAPP";
  jobClosed: boolean | null;
  jobClosedAt: string | null;
  createdAt: string;
}

export interface ProData {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  /** null = טרם הוגדר ע"י מנהל */
  city: string | null;
  profession: string | null;
  pricePerLead: number;
  isActive: boolean;
  adminLocked: boolean;
  telegramChatId?: string | null;
  user: { email: string };
  leads: Lead[];
  calls: Call[];
}

export type ActivityItem = ({ kind: "lead" } & Lead) | ({ kind: "call" } & Call);
export type Tab = "overview" | "activity" | "profile";
