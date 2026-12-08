console.log("Tracker code loaded");

type ApplicationStatus = | "Did not apply" | "Applied" | "Interview" | "Offer" | "Rejected";
const allowedStatuses: ApplicationStatus[] = [
      "Did not apply",
      "Applied",
      "Interview",
      "Offer",
      "Rejected"
    ];
interface Application { // describes what information each application holds
  id: number;
  company: string;
  position: string;
  deadline: string;
  jobLink: string;
  notes: string;
  status: ApplicationStatus;
}

interface DeadlineInformation {
  text: string;
  daysRemaining: number | null;
  isUrgent: boolean;
}

const storageKey = "internship-tracker-applications";

let applications: Application[] = []; //stores the application objects

let nextApplicationId: number = 1; // gives each new application a different number during this session
let editingApplicationId: number | null = null; //remembers which application we are editing. null means we are adding a new one.


//read the form and change the page:
const applicationForm = document.querySelector<HTMLFormElement>("#application-form")!;

const companyInput = document.querySelector<HTMLInputElement>("#company")!;
const positionInput = document.querySelector<HTMLInputElement>("#position")!;
const deadlineInput = document.querySelector<HTMLInputElement>("#deadline")!;
const jobLinkInput = document.querySelector<HTMLInputElement>("#job-link")!;
const notesInput = document.querySelector<HTMLTextAreaElement>("#notes")!;

const formTitle = document.querySelector<HTMLHeadingElement>("#form-title")!;
const submitButton = document.querySelector<HTMLButtonElement>("#submit-button")!;

const cancelButton = document.querySelector<HTMLButtonElement>("#cancel-button")!;

const formMessage = document.querySelector<HTMLParagraphElement>("#form-message")!;

const applicationList = document.querySelector<HTMLUListElement>("#application-list")!;

const emptyMessage = document.querySelector<HTMLParagraphElement>("#empty-message")!;

const companySearchInput = document.querySelector<HTMLInputElement>("#company-search")!;

const statusFilter = document.querySelector<HTMLSelectElement>("#status-filter")!;

const noMatchesMessage = document.querySelector<HTMLParagraphElement>("#no-matches-message")!;

const upcomingDeadlinesList = document.querySelector<HTMLUListElement>("#upcoming-deadlines-list")!;

const noUpcomingMessage = document.querySelector<HTMLParagraphElement>("#no-upcoming-message")!;

const totalApplicationsParagraph = document.querySelector<HTMLParagraphElement>( "#total-applications")!;
const statusCountsList = document.querySelector<HTMLUListElement>("#status-counts")!;

// function for displaying informaion:
function createDetailParagraph(
  label: string,
  value: string
): HTMLParagraphElement {
  const paragraph = document.createElement("p");

  paragraph.textContent = `${label}: ${value}`;

  return paragraph;
}

// 
function saveApplications(): void {
  try {
    const applicationsJson = JSON.stringify(applications); // converts the array into JSON text

    localStorage.setItem(storageKey, applicationsJson);
  } catch (error) {
    console.error("Could not save applications:", error);

    formMessage.textContent ="Your changes could not be saved. They may be lost after a refresh.";
  }
}

// checks whether a value is one of our allowed statuses
function isApplicationStatus(value: unknown): value is ApplicationStatus {
  return (
    value === "Did not apply" ||
    value === "Applied" ||
    value === "Interview" ||
    value === "Offer" ||
    value === "Rejected"
  );
}

// checks if application form is valid
function isApplication(value: unknown): value is Application {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const application = value as Record<string, unknown>;

  return (
    typeof application.id === "number" &&
    Number.isSafeInteger(application.id) &&
    application.id > 0 &&
    typeof application.company === "string" &&
    typeof application.position === "string" &&
    typeof application.deadline === "string" &&
    typeof application.jobLink === "string" &&
    typeof application.notes === "string" &&
    isApplicationStatus(application.status)
  );
}

// function to display applications
function displayApplications(): void {
  applicationList.replaceChildren();

  const matchingApplications = getMatchingApplications();

  emptyMessage.hidden = applications.length > 0;

  noMatchesMessage.hidden =
    applications.length === 0 ||
    matchingApplications.length > 0;

  for (const application of matchingApplications) {
    const listItem = document.createElement("li");
    listItem.className = "application-item";

    const heading = document.createElement("h3");
    heading.textContent =
      `${application.company}: ${application.position}`;

    listItem.appendChild(heading);

    // application dropdown menu:
    const statusParagraph = document.createElement("p");

    const statusLabel = document.createElement("label");
    statusLabel.textContent = "Status: ";
    statusLabel.htmlFor = `status-${application.id}`;

    const statusSelect = document.createElement("select");
    statusSelect.className = "status-select";
    statusSelect.dataset.status = application.status;
    statusSelect.id = `status-${application.id}`;

    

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
    updateApplicationStatus(application.id, selectedStatus);
  }
  });

  statusParagraph.appendChild(statusLabel);
  statusParagraph.appendChild(statusSelect);

  listItem.appendChild(statusParagraph);

   const deadlineInformation = checkDeadline(application.deadline);

const deadlineParagraph = createDetailParagraph(
  "Deadline",
  deadlineInformation.text
);

deadlineParagraph.classList.toggle(
  "urgent-deadline",
  deadlineInformation.isUrgent
);

listItem.appendChild(deadlineParagraph);

    listItem.appendChild(
      createDetailParagraph(
        "Job link",
        application.jobLink || "Not provided"
      )
    );

    listItem.appendChild(
      createDetailParagraph(
        "Notes",
        application.notes || "Not provided"
      )
    );

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.textContent = "Edit";

    editButton.addEventListener("click", () => {
      startEditingApplication(application.id);
    });

    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-button";
    deleteButton.type = "button";
    deleteButton.textContent = "Delete";

    deleteButton.addEventListener("click", () => {
      deleteApplication(application.id);
    });

    const actionButtons = document.createElement("div");
    actionButtons.className = "application-actions";

    actionButtons.appendChild(editButton);
    actionButtons.appendChild(deleteButton);

    listItem.appendChild(actionButtons);

    applicationList.appendChild(listItem);
  }
  displayUpcomingDeadlines();
  displayApplicationStatistics();
}

// returns the form to adding mode after submitting or canceling an edit
function resetApplicationForm(): void {
  applicationForm.reset();

  editingApplicationId = null;

  formTitle.textContent = "Add an application";
  submitButton.textContent = "Add application";
  cancelButton.hidden = true;
  formMessage.textContent = "";
}

// Add application:
function handleApplicationSubmit(event: SubmitEvent): void {
  event.preventDefault(); // stops the form from refreshing the page

  const company = companyInput.value.trim(); // trim(): removes spaces from the beginning and end of text
  const position = positionInput.value.trim();
  const deadline = deadlineInput.value;
  const jobLink = jobLinkInput.value.trim();
  const notes = notesInput.value.trim();

  if (company === "" || position === "") {
    formMessage.textContent = "Please enter a company and position.";
    return;
  }

  if (editingApplicationId === null) {
    const newApplication: Application = {
      id: nextApplicationId,
      company: company,
      position: position,
      deadline: deadline,
      jobLink: jobLink,
      notes: notes,
      status: "Applied"
    };

    applications.push(newApplication);
    nextApplicationId++;
  } else {
    const applicationToEdit = applications.find(
      (application) => application.id === editingApplicationId
    );

    if (!applicationToEdit) {
      formMessage.textContent = "This application could not be found.";
      return;
    }

    applicationToEdit.company = company;
    applicationToEdit.position = position;
    applicationToEdit.deadline = deadline;
    applicationToEdit.jobLink = jobLink;
    applicationToEdit.notes = notes;
  }

  resetApplicationForm();
  displayApplications();
  saveApplications();
}

// load an application into the form for editing
//"Edit" copies the saved information into the form. The array changes only when the user clicks Save changes
function startEditingApplication(applicationId: number): void {
  const applicationToEdit = applications.find(
    (application) => application.id === applicationId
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

// Delete:
// If the deleted application was being edited, we also reset the form
function deleteApplication(applicationId: number): void {
  const applicationIndex = applications.findIndex(
    (application) => application.id === applicationId
  );

  if (applicationIndex === -1) {
    return;
  }

  applications.splice(applicationIndex, 1); // removes one item at that position

  if (editingApplicationId === applicationId) {
    resetApplicationForm();
  }

  displayApplications();
  saveApplications();
}

// (empty search matches every company)
function getMatchingApplications(): Application[] {
  const searchText = companySearchInput.value.trim().toLowerCase();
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

// LOAD FUNCTIONS
function loadApplications(): void {
  try {
    const savedApplications = localStorage.getItem(storageKey);

    if (savedApplications === null) {
      return;
    }

    const parsedData: unknown = JSON.parse(savedApplications);

    if (!Array.isArray(parsedData)) {
      throw new Error("Saved applications must be an array.");
    }

    const loadedApplications: Application[] = [];

    for (const item of parsedData) {
      if (!isApplication(item)) {
        throw new Error("A saved application has invalid information.");
      }

      const duplicateId = loadedApplications.some(
        (application) => application.id === item.id
      );

      if (duplicateId) {
        throw new Error("Saved applications contain duplicate IDs.");
      }

      loadedApplications.push(item);
    }

    applications = loadedApplications;

    let highestId = 0;

    for (const application of applications) {
      if (application.id > highestId) {
        highestId = application.id;
      }
    }

    nextApplicationId = highestId + 1;
  } catch (error) {
    console.error("Could not load applications:", error);

    formMessage.textContent =
      "Saved applications could not be loaded.";
  }
}

// update: finds the application by ID, changes its status, updates the page, and saves the array
function updateApplicationStatus(
  applicationId: number,
  newStatus: ApplicationStatus
): void {
  const applicationToUpdate = applications.find(
    (application) => application.id === applicationId
  );

  if (!applicationToUpdate) {
    return;
  }

  applicationToUpdate.status = newStatus;

  displayApplications();
  saveApplications();
}

// function that counts days until deadline (if we passed deadline or not)
function checkDeadline(deadline: string): DeadlineInformation {
  if (deadline === "") {
    return {
      text: "No deadline",
      daysRemaining: null,
      isUrgent: false
    };
  }

  const [year, month, day] = deadline.split("-").map(Number);

  const today = new Date();

  const todayCalendarDate = Date.UTC( // gives those calendar dates a consistent number for subtraction, avoiding daylight-saving differences
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  const deadlineCalendarDate = Date.UTC(
    year,
    month - 1,
    day
  );

  const millisecondsPerDay = 24 * 60 * 60 * 1000;

  const daysRemaining = (deadlineCalendarDate - todayCalendarDate) / millisecondsPerDay; 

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
    text: `${deadline} — ${daysRemaining} days remaining`,
    daysRemaining: daysRemaining,
    isUrgent: daysRemaining < 7 // deadline is urgent when it is in 1-6 days
  };
}

// displays upcoming deadlines
function displayUpcomingDeadlines(): void {
  upcomingDeadlinesList.replaceChildren();
  // dates from the date input use YYYY-MM-DD, so sorting these strings places them in calendar order
  const upcomingApplications = applications.filter((application) => { // creates a separate array. Sorting it does not rearrange main array
    const information = checkDeadline(application.deadline);

    return (
      information.daysRemaining !== null &&
      information.daysRemaining >= 0
    );
  });

  upcomingApplications.sort((first, second) => {
    return first.deadline.localeCompare(second.deadline);
  });

  noUpcomingMessage.hidden = upcomingApplications.length > 0;

  for (const application of upcomingApplications) {
    const information = checkDeadline(application.deadline);
    const listItem = document.createElement("li");

    listItem.textContent = `${application.company} — ${application.position}: ` + information.text;

    listItem.classList.toggle(
      "urgent-deadline",
      information.isUrgent
    );

    upcomingDeadlinesList.appendChild(listItem);
  }
}

// shows statistics
function displayApplicationStatistics(): void {
  totalApplicationsParagraph.textContent = `Total applications: ${applications.length}`; // all application, even the one where user did not apply

  statusCountsList.replaceChildren();

  for (const status of allowedStatuses) {
    const count = applications.filter((application) => {
      return application.status === status;
    }).length;

    const listItem = document.createElement("li");
    listItem.textContent = `${status}: ${count}`;

    statusCountsList.appendChild(listItem);
  }
}


// Submit buttoms (listeners)
applicationForm.addEventListener("submit", handleApplicationSubmit);

cancelButton.addEventListener("click", () => {
  resetApplicationForm();
});

companySearchInput.addEventListener("input", () => {
  displayApplications();
});

statusFilter.addEventListener("change", () => {
  displayApplications();
});

loadApplications();
displayApplications();

// things to do:
// Improve storing method. Now it is localStorage: data belongs to the browser and website address so entering new website or clearing data removes evrething