import type { Session } from "@supabase/supabase-js";

import { supabase } from "./config/supabase";

import type {
  Application,
  ApplicationStatus
} from "./types";

import {
  signIn,
  signUp,
  signOut
} from "./services/authService";

import { localStorageService } from "./services/localStorageService";
import { supabaseService } from "./services/supabaseService";
import type { StorageService } from "./services/storage";

console.log("Tracker code loaded");


// APPLICATION TYPES AND STATE

const allowedStatuses: ApplicationStatus[] = [
  "Did not apply",
  "Applied",
  "Interview",
  "Offer",
  "Rejected"
];

interface DeadlineInformation {
  text: string;
  daysRemaining: number | null;
  isUrgent: boolean;
}

interface AppState {
  isAuthenticated: boolean;
  userId: string | null;
  userEmail: string | null;
  isLoading: boolean;
  error: string | null;
  saveStatus: "saved" | "saving" | "error";
}

const appState: AppState = {
  isAuthenticated: false,
  userId: null,
  userEmail: null,
  isLoading: true,
  error: null,
  saveStatus: "saved"
};

// Stores the application objects
let applications: Application[] = [];

// Remembers which application we are editing.
// Null means we are adding a new one.
let editingApplicationId: string | null = null;

// Guest mode is the default storage method.
let activeStorage: StorageService = localStorageService;

let sessionVersion = 0;
let authBusy = false;


// READ THE FORM AND CHANGE THE PAGE

const applicationForm =
  document.querySelector<HTMLFormElement>(
    "#application-form"
  )!;

const companyInput =
  document.querySelector<HTMLInputElement>("#company")!;

const positionInput =
  document.querySelector<HTMLInputElement>("#position")!;

const deadlineInput =
  document.querySelector<HTMLInputElement>("#deadline")!;

const jobLinkInput =
  document.querySelector<HTMLInputElement>("#job-link")!;

const notesInput =
  document.querySelector<HTMLTextAreaElement>("#notes")!;

const formTitle =
  document.querySelector<HTMLHeadingElement>("#form-title")!;

const submitButton =
  document.querySelector<HTMLButtonElement>("#submit-button")!;

const cancelButton =
  document.querySelector<HTMLButtonElement>("#cancel-button")!;

const formMessage =
  document.querySelector<HTMLParagraphElement>("#form-message")!;

const applicationList =
  document.querySelector<HTMLUListElement>("#application-list")!;

const emptyMessage =
  document.querySelector<HTMLParagraphElement>("#empty-message")!;

const companySearchInput =
  document.querySelector<HTMLInputElement>("#company-search")!;

const statusFilter =
  document.querySelector<HTMLSelectElement>("#status-filter")!;

const noMatchesMessage =
  document.querySelector<HTMLParagraphElement>(
    "#no-matches-message"
  )!;

const upcomingDeadlinesList =
  document.querySelector<HTMLUListElement>(
    "#upcoming-deadlines-list"
  )!;

const noUpcomingMessage =
  document.querySelector<HTMLParagraphElement>(
    "#no-upcoming-message"
  )!;

const totalApplicationsParagraph =
  document.querySelector<HTMLParagraphElement>(
    "#total-applications"
  )!;

const statusCountsList =
  document.querySelector<HTMLUListElement>("#status-counts")!;


// AUTHENTICATION ELEMENTS

const guestView =
  document.querySelector<HTMLDivElement>("#guest-view")!;

const userView =
  document.querySelector<HTMLDivElement>("#user-view")!;

const signInButton =
  document.querySelector<HTMLButtonElement>("#sign-in-btn")!;

const signUpButton =
  document.querySelector<HTMLButtonElement>("#sign-up-btn")!;

const signOutButton =
  document.querySelector<HTMLButtonElement>("#sign-out-btn")!;

const userEmail =
  document.querySelector<HTMLSpanElement>("#user-email")!;

const connectionStatus =
  document.querySelector<HTMLSpanElement>(
    "#connection-status"
  )!;


// ERROR HANDLING

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error
  ) {
    return String(error.message);
  }

  return "Something went wrong. Please try again.";
}

function showSaveError(message: string): void {
  appState.error = message;
  appState.saveStatus = "error";

  formMessage.textContent = message;

  renderSaveStatus();
}


// AUTHENTICATION UI

function renderAuthUI(): void {
  guestView.hidden = appState.isAuthenticated;
  userView.hidden = !appState.isAuthenticated;

  userEmail.textContent = appState.userEmail || "";

  signInButton.disabled =
    !supabase || appState.isLoading || authBusy ||
    appState.saveStatus === "saving";

  signUpButton.disabled =
    !supabase || appState.isLoading || authBusy ||
    appState.saveStatus === "saving";

  signOutButton.disabled =
    appState.isLoading || authBusy ||
    appState.saveStatus === "saving";

  signInButton.title = supabase
    ? ""
    : "Cloud sync is not configured.";

  signUpButton.title = signInButton.title;

  renderSaveStatus();
}


// Displays the current storage and saving status

function renderSaveStatus(): void {
  submitButton.disabled =
    appState.isLoading ||
    appState.saveStatus === "saving" ||
    authBusy;

  if (appState.isLoading) {
    connectionStatus.textContent = "Loading...";
    return;
  }

  if (appState.saveStatus === "saving") {
    connectionStatus.textContent = "Saving...";
    return;
  }

  if (appState.saveStatus === "error") {
    connectionStatus.textContent = "Sync error";
    return;
  }

  connectionStatus.textContent = appState.isAuthenticated
    ? "Cloud connected"
    : "Guest mode";
}


// SESSION HANDLER

async function handleAuthSession(
  session: Session | null
): Promise<void> {

  const version = ++sessionVersion;

  appState.isLoading = true;
  appState.error = null;
  appState.saveStatus = "saved";

  appState.isAuthenticated = session !== null;
  appState.userId = session?.user.id ?? null;
  appState.userEmail = session?.user.email ?? null;

  // Choose storage based on authentication.
  activeStorage = session
    ? supabaseService
    : localStorageService;

  // Immediately remove the previous account's data.
  applications = [];

  resetApplicationForm();
  renderAuthUI();
  displayApplications();

  try {
    const loadedApplications =
      await activeStorage.getAll();

    // Ignore an old request if the session has changed.
    if (version !== sessionVersion) return;

    applications = loadedApplications;

  } catch (error) {
    if (version !== sessionVersion) return;

    console.error("Failed to load applications:", error);

    showSaveError(
      "Unable to load your applications: " +
      getErrorMessage(error)
    );

  } finally {
    if (version === sessionVersion) {
      appState.isLoading = false;

      renderAuthUI();
      displayApplications();
    }
  }
}


// AUTHENTICATION DIALOG

// Creates a form for entering an email and password.
// Passwords are hidden instead of using a regular prompt.

interface AuthCredentials {
  email: string;
  password: string;
}

function requestCredentials(
  mode: "sign-in" | "sign-up"
): Promise<AuthCredentials | null> {

  return new Promise((resolve) => {

    const dialog = document.createElement("dialog");

    dialog.style.padding = "24px";
    dialog.style.border = "1px solid #d1d5db";
    dialog.style.borderRadius = "12px";
    dialog.style.width = "min(400px, 90vw)";

    const form = document.createElement("form");

    form.style.display = "grid";
    form.style.gap = "12px";

    const heading = document.createElement("h2");

    heading.textContent =
      mode === "sign-in"
        ? "Sign in"
        : "Create account";

    const emailLabel = document.createElement("label");

    emailLabel.textContent = "Email";
    emailLabel.htmlFor = "auth-email";

    const emailInput = document.createElement("input");

    emailInput.id = "auth-email";
    emailInput.type = "email";
    emailInput.placeholder = "you@example.com";
    emailInput.autocomplete = "email";
    emailInput.required = true;

    const passwordLabel = document.createElement("label");

    passwordLabel.textContent = "Password";
    passwordLabel.htmlFor = "auth-password";

    const passwordInput = document.createElement("input");

    passwordInput.id = "auth-password";
    passwordInput.type = "password";
    passwordInput.required = true;

    passwordInput.autocomplete =
      mode === "sign-in"
        ? "current-password"
        : "new-password";

    if (mode === "sign-up") {
      passwordInput.minLength = 6;
    }

    const confirmButton = document.createElement("button");

    confirmButton.type = "submit";

    confirmButton.textContent =
      mode === "sign-in"
        ? "Sign in"
        : "Create account";

    const closeButton = document.createElement("button");

    closeButton.type = "button";
    closeButton.textContent = "Cancel";

    let finished = false;

    function finish(
      credentials: AuthCredentials | null
    ): void {
      if (finished) return;

      finished = true;

      dialog.close();
      dialog.remove();

      resolve(credentials);
    }

    form.addEventListener("submit", (event) => {
      event.preventDefault();

      finish({
        email: emailInput.value.trim(),
        password: passwordInput.value
      });
    });

    closeButton.addEventListener("click", () => {
      finish(null);
    });

    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      finish(null);
    });

    form.append(
      heading,
      emailLabel,
      emailInput,
      passwordLabel,
      passwordInput,
      confirmButton,
      closeButton
    );

    dialog.appendChild(form);
    document.body.appendChild(dialog);

    dialog.showModal();

    emailInput.focus();
  });
}


// SIGN IN

async function handleSignIn(): Promise<void> {
  if (authBusy || !supabase) return;

  authBusy = true;
  renderAuthUI();

  try {
    const credentials =
      await requestCredentials("sign-in");

    if (!credentials) return;

    await signIn(
      credentials.email,
      credentials.password
    );

    // The authentication listener loads account data.

  } catch (error) {
    console.error("Sign-in failed:", error);

    alert(getErrorMessage(error));

  } finally {
    authBusy = false;
    renderAuthUI();
  }
}


// CREATE ACCOUNT

async function handleSignUp(): Promise<void> {
  if (authBusy || !supabase) return;

  authBusy = true;
  renderAuthUI();

  try {
    const credentials =
      await requestCredentials("sign-up");

    if (!credentials) return;

    const data = await signUp(
      credentials.email,
      credentials.password
    );

    if (!data.session) {
      alert(
        "Please check your email to confirm your account."
      );
    } else {
      alert("Your account has been created!");
    }

  } catch (error) {
    console.error("Sign-up failed:", error);

    alert(getErrorMessage(error));

  } finally {
    authBusy = false;
    renderAuthUI();
  }
}


// SIGN OUT

async function handleSignOut(): Promise<void> {
  if (authBusy) return;

  authBusy = true;
  renderAuthUI();

  try {
    await signOut();

    // The authentication listener restores guest mode.

  } catch (error) {
    console.error("Sign-out failed:", error);

    alert(getErrorMessage(error));

  } finally {
    authBusy = false;
    renderAuthUI();
  }
}


// FUNCTION FOR DISPLAYING INFORMATION

function createDetailParagraph(
  label: string,
  value: string
): HTMLParagraphElement {

  const paragraph = document.createElement("p");

  paragraph.textContent = `${label}: ${value}`;

  return paragraph;
}


// Checks whether a value is one of our allowed statuses.

function isApplicationStatus(
  value: unknown
): value is ApplicationStatus {

  return (
    value === "Did not apply" ||
    value === "Applied" ||
    value === "Interview" ||
    value === "Offer" ||
    value === "Rejected"
  );
}


// DISPLAY APPLICATIONS

function displayApplications(): void {

  applicationList.replaceChildren();

  const matchingApplications =
    getMatchingApplications();

  emptyMessage.hidden =
    appState.isLoading || applications.length > 0;

  noMatchesMessage.hidden =
    appState.isLoading ||
    applications.length === 0 ||
    matchingApplications.length > 0;

  const controlsDisabled =
    appState.isLoading ||
    appState.saveStatus === "saving" ||
    authBusy;

  for (const application of matchingApplications) {

    const listItem = document.createElement("li");

    listItem.className = "application-item";

    const heading = document.createElement("h3");

    heading.textContent =
      `${application.company}: ${application.position}`;

    listItem.appendChild(heading);


    // Application dropdown menu

    const statusParagraph =
      document.createElement("p");

    const statusLabel =
      document.createElement("label");

    statusLabel.textContent = "Status: ";

    statusLabel.htmlFor =
      `status-${application.id}`;

    const statusSelect =
      document.createElement("select");

    statusSelect.className = "status-select";

    statusSelect.dataset.status =
      application.status;

    statusSelect.id =
      `status-${application.id}`;

    statusSelect.disabled = controlsDisabled;

    for (const status of allowedStatuses) {

      const option = document.createElement("option");

      option.value = status;
      option.textContent = status;

      statusSelect.appendChild(option);
    }

    statusSelect.value = application.status;

    statusSelect.addEventListener("change", () => {

      const selectedStatus = statusSelect.value;

      if (isApplicationStatus(selectedStatus)) {

        void updateApplicationStatus(
          application.id,
          selectedStatus
        );
      }
    });

    statusParagraph.appendChild(statusLabel);
    statusParagraph.appendChild(statusSelect);

    listItem.appendChild(statusParagraph);


    // Deadline information

    const deadlineInformation =
      checkDeadline(application.deadline);

    const deadlineParagraph =
      createDetailParagraph(
        "Deadline",
        deadlineInformation.text
      );

    deadlineParagraph.classList.toggle(
      "urgent-deadline",
      deadlineInformation.isUrgent
    );

    listItem.appendChild(deadlineParagraph);


    // Job link

    const linkParagraph =
      document.createElement("p");

    linkParagraph.textContent = "Job link: ";

    if (application.jobLink) {
      try {
        const url = new URL(application.jobLink);

        if (
          url.protocol !== "https:" &&
          url.protocol !== "http:"
        ) {
          throw new Error("Invalid URL");
        }

        const link = document.createElement("a");

        link.href = url.href;
        link.textContent = "View job posting";
        link.target = "_blank";
        link.rel = "noopener noreferrer";

        linkParagraph.appendChild(link);

      } catch {
        linkParagraph.append(
          application.jobLink
        );
      }

    } else {
      linkParagraph.append("Not provided");
    }

    listItem.appendChild(linkParagraph);


    // Notes

    listItem.appendChild(
      createDetailParagraph(
        "Notes",
        application.notes || "Not provided"
      )
    );


    // Edit button

    const editButton =
      document.createElement("button");

    editButton.type = "button";
    editButton.textContent = "Edit";
    editButton.disabled = controlsDisabled;

    editButton.addEventListener("click", () => {
      startEditingApplication(application.id);
    });


    // Delete button

    const deleteButton =
      document.createElement("button");

    deleteButton.className = "delete-button";
    deleteButton.type = "button";
    deleteButton.textContent = "Delete";
    deleteButton.disabled = controlsDisabled;

    deleteButton.addEventListener("click", () => {
      void deleteApplication(application.id);
    });


    // Application action buttons

    const actionButtons =
      document.createElement("div");

    actionButtons.className =
      "application-actions";

    actionButtons.appendChild(editButton);
    actionButtons.appendChild(deleteButton);

    listItem.appendChild(actionButtons);

    applicationList.appendChild(listItem);
  }

  displayUpcomingDeadlines();
  displayApplicationStatistics();
}


// Returns the form to adding mode after submitting
// or canceling an edit.

function resetApplicationForm(): void {

  applicationForm.reset();

  editingApplicationId = null;

  formTitle.textContent = "Add an application";

  submitButton.textContent = "Add application";

  cancelButton.hidden = true;

  formMessage.textContent = "";
}


// Checks whether the user can currently modify data.

function canModifyApplications(): boolean {
  return (
    !appState.isLoading &&
    !authBusy &&
    appState.saveStatus !== "saving"
  );
}


// Changes the saving status and updates the page.

function setSaving(): void {
  appState.saveStatus = "saving";
  appState.error = null;

  formMessage.textContent = "Saving...";

  renderAuthUI();
  displayApplications();
}

function setSaved(message: string): void {
  appState.saveStatus = "saved";
  appState.error = null;

  formMessage.textContent = message;

  renderAuthUI();
  displayApplications();
}


// ADD OR EDIT APPLICATION

async function handleApplicationSubmit(
  event: SubmitEvent
): Promise<void> {

  // Stops the form from refreshing the page.
  event.preventDefault();

  if (!canModifyApplications()) return;

  // trim() removes spaces from the beginning
  // and end of text.

  const company = companyInput.value.trim();

  const position = positionInput.value.trim();

  const deadline = deadlineInput.value;

  const jobLink = jobLinkInput.value.trim();

  const notes = notesInput.value.trim();

  if (company === "" || position === "") {

    formMessage.textContent =
      "Please enter a company and position.";

    return;
  }

  const version = sessionVersion;
  const storage = activeStorage;
  const editingId = editingApplicationId;

  setSaving();

  try {

    if (editingId === null) {

      const newApplication: Application = {

        // Creates a unique ID that works across devices.
        id: crypto.randomUUID(),

        company: company,
        position: position,
        deadline: deadline,
        jobLink: jobLink,
        notes: notes,
        status: "Applied"
      };

      // Save using either localStorage or Supabase.
      await storage.add(newApplication);

      if (version !== sessionVersion) return;

      applications.push(newApplication);

      resetApplicationForm();

      setSaved("Application added successfully!");

    } else {

      const applicationToEdit =
        applications.find(
          (application) =>
            application.id === editingId
        );

      if (!applicationToEdit) {
        throw new Error(
          "This application could not be found."
        );
      }

      const updates: Partial<Application> = {
        company,
        position,
        deadline,
        jobLink,
        notes
      };

      await storage.update(editingId, updates);

      if (version !== sessionVersion) return;

      // Update the array only after successful saving.
      applications = applications.map(
        (application) =>
          application.id === editingId
            ? { ...application, ...updates }
            : application
      );

      resetApplicationForm();

      setSaved("Application updated successfully!");
    }

  } catch (error) {

    if (version !== sessionVersion) return;

    console.error("Could not save application:", error);

    showSaveError(
      "Could not save application: " +
      getErrorMessage(error)
    );

    renderAuthUI();
    displayApplications();
  }
}


// LOAD AN APPLICATION INTO THE FORM FOR EDITING

// "Edit" copies the saved information into the form.
// The array changes only when the user clicks Save changes.

function startEditingApplication(
  applicationId: string
): void {

  if (!canModifyApplications()) return;

  const applicationToEdit =
    applications.find(
      (application) =>
        application.id === applicationId
    );

  if (!applicationToEdit) {
    return;
  }

  editingApplicationId = applicationToEdit.id;

  companyInput.value = applicationToEdit.company;

  positionInput.value = applicationToEdit.position;

  deadlineInput.value = applicationToEdit.deadline;

  jobLinkInput.value = applicationToEdit.jobLink;

  notesInput.value = applicationToEdit.notes;

  formTitle.textContent = "Edit application";

  submitButton.textContent = "Save changes";

  cancelButton.hidden = false;

  formMessage.textContent = "";

  companyInput.focus();
}


// DELETE APPLICATION

// If the deleted application was being edited,
// we also reset the form.

async function deleteApplication(
  applicationId: string
): Promise<void> {

  if (!canModifyApplications()) return;

  const confirmed = confirm(
    "Are you sure you want to delete this application?"
  );

  if (!confirmed) return;

  const version = sessionVersion;
  const storage = activeStorage;

  setSaving();

  try {

    await storage.delete(applicationId);

    if (version !== sessionVersion) return;

    // Remove from memory only after successful deletion.
    applications = applications.filter(
      (application) =>
        application.id !== applicationId
    );

    if (editingApplicationId === applicationId) {
      resetApplicationForm();
    }

    setSaved("Application deleted successfully.");

  } catch (error) {

    if (version !== sessionVersion) return;

    console.error("Failed to delete application:", error);

    showSaveError(
      "Could not delete application: " +
      getErrorMessage(error)
    );

    renderAuthUI();
    displayApplications();
  }
}


// SEARCH AND FILTER

// Empty search matches every company.

function getMatchingApplications(): Application[] {

  const searchText =
    companySearchInput.value.trim().toLowerCase();

  const selectedStatus = statusFilter.value;

  return applications.filter((application) => {

    const matchesCompany = application.company
      .toLowerCase()
      .includes(searchText);

    const matchesStatus =
      selectedStatus === "all" ||
      application.status === selectedStatus;

    return matchesCompany && matchesStatus;
  });
}


// UPDATE APPLICATION STATUS

// Finds the application by ID, changes its status,
// updates the page, and saves the application.

async function updateApplicationStatus(
  applicationId: string,
  newStatus: ApplicationStatus
): Promise<void> {

  if (!canModifyApplications()) return;

  const applicationToUpdate =
    applications.find(
      (application) =>
        application.id === applicationId
    );

  if (!applicationToUpdate) {
    return;
  }

  const version = sessionVersion;
  const storage = activeStorage;

  setSaving();

  try {

    await storage.update(applicationId, {
      status: newStatus
    });

    if (version !== sessionVersion) return;

    applicationToUpdate.status = newStatus;

    setSaved("Status updated successfully.");

  } catch (error) {

    if (version !== sessionVersion) return;

    console.error("Failed to update status:", error);

    showSaveError(
      "Could not update status: " +
      getErrorMessage(error)
    );

    renderAuthUI();
    displayApplications();
  }
}


// DEADLINE INFORMATION

// Counts days until the deadline and checks
// whether the deadline has already passed.

function checkDeadline(
  deadline: string
): DeadlineInformation {

  if (!deadline) {

    return {
      text: "No deadline",
      daysRemaining: null,
      isUrgent: false
    };
  }

  const [year, month, day] =
    deadline.split("-").map(Number);

  const today = new Date();

  // Gives calendar dates a consistent number
  // for subtraction, avoiding daylight-saving differences.

  const todayCalendarDate = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  const deadlineCalendarDate = Date.UTC(
    year,
    month - 1,
    day
  );

  if (!Number.isFinite(deadlineCalendarDate)) {
    return {
      text: "Invalid deadline",
      daysRemaining: null,
      isUrgent: false
    };
  }

  const millisecondsPerDay =
    24 * 60 * 60 * 1000;

  const daysRemaining =
    (deadlineCalendarDate - todayCalendarDate) /
    millisecondsPerDay;

  if (daysRemaining < 0) {

    return {
      text: `${deadline} — Passed`,
      daysRemaining: daysRemaining,
      isUrgent: false
    };
  }

  if (daysRemaining === 0) {

    return {
      text: `${deadline} — Due today`,
      daysRemaining: daysRemaining,
      isUrgent: true
    };
  }

  return {

    text:
      `${deadline} — ${daysRemaining} ` +
      `${daysRemaining === 1 ? "day" : "days"} remaining`,

    daysRemaining: daysRemaining,

    // Deadline is urgent when it is in 1–6 days.
    isUrgent: daysRemaining < 7
  };
}


// DISPLAY UPCOMING DEADLINES

function displayUpcomingDeadlines(): void {

  upcomingDeadlinesList.replaceChildren();

  // Creates a separate array.
  // Sorting it does not rearrange the main array.

  const upcomingApplications =
    applications.filter((application) => {

      const information =
        checkDeadline(application.deadline);

      return (
        information.daysRemaining !== null &&
        information.daysRemaining >= 0
      );
    });

  // Dates from the date input use YYYY-MM-DD,
  // so sorting these strings places them in calendar order.

  upcomingApplications.sort((first, second) => {

    return first.deadline.localeCompare(
      second.deadline
    );
  });

  noUpcomingMessage.hidden =
    appState.isLoading ||
    upcomingApplications.length > 0;

  for (const application of upcomingApplications) {

    const information =
      checkDeadline(application.deadline);

    const listItem = document.createElement("li");

    listItem.textContent =
      `${application.company} — ${application.position}: ` +
      information.text;

    listItem.classList.toggle(
      "urgent-deadline",
      information.isUrgent
    );

    upcomingDeadlinesList.appendChild(listItem);
  }
}


// DISPLAY STATISTICS

function displayApplicationStatistics(): void {

  // Counts all applications, including the ones
  // where the user did not apply.

  totalApplicationsParagraph.textContent =
    `Total applications: ${applications.length}`;

  statusCountsList.replaceChildren();

  for (const status of allowedStatuses) {

    const count = applications.filter(
      (application) => {
        return application.status === status;
      }
    ).length;

    const listItem = document.createElement("li");

    listItem.textContent = `${status}: ${count}`;

    statusCountsList.appendChild(listItem);
  }
}


// EVENT LISTENERS

applicationForm.addEventListener(
  "submit",
  (event) => {
    void handleApplicationSubmit(event);
  }
);

cancelButton.addEventListener("click", () => {
  resetApplicationForm();
});

companySearchInput.addEventListener("input", () => {
  displayApplications();
});

statusFilter.addEventListener("change", () => {
  displayApplications();
});


// AUTHENTICATION BUTTON LISTENERS

signInButton.addEventListener("click", (event) => {
  event.preventDefault();
  void handleSignIn();
});

signUpButton.addEventListener("click", (event) => {
  event.preventDefault();
  void handleSignUp();
});

signOutButton.addEventListener("click", (event) => {
  event.preventDefault();
  void handleSignOut();
});


// AUTHENTICATION INITIALIZATION

function initializeApp(): void {

  renderAuthUI();
  displayApplications();

  if (supabase) {

    // Automatically detects when the user signs in,
    // signs out, or restores an existing session.

    supabase.auth.onAuthStateChange(
      (event, session) => {

        if (
          event === "INITIAL_SESSION" ||
          event === "SIGNED_IN" ||
          event === "SIGNED_OUT" ||
          event === "USER_UPDATED"
        ) {

          // Run outside the authentication callback
          // to avoid blocking other Supabase auth methods.

          setTimeout(() => {

            // Avoid unnecessarily reloading data when
            // Supabase reports the same signed-in user.

            if (
              event === "SIGNED_IN" &&
              !appState.isLoading &&
              appState.userId === session?.user.id
            ) {
              return;
            }

            void handleAuthSession(session);

          }, 0);
        }
      }
    );

  } else {

    // If Supabase is not configured,
    // the tracker still works in guest mode.

    void handleAuthSession(null);
  }
}


// START THE APPLICATION

initializeApp();