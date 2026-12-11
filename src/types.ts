export type ApplicationStatus =
  | "Did not apply"
  | "Applied"
  | "Interview"
  | "Offer"
  | "Rejected";

// Describes what information each application holds
export interface Application {
  id: string;
  company: string;
  position: string;
  deadline: string;
  jobLink: string;
  notes: string;
  status: ApplicationStatus;
}