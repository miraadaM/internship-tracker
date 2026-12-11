# Internship Tracker

A web application built with TypeScript that helps students organize, manage, and track their internship applications in one place.

Users can use the application without creating an account or sign in to save their applications in the cloud and access them across different devices.

## Features

### Application Management

- Add, edit, and delete internship applications.
- Store company names, positions, deadlines, job links, and personal notes.
- Update application statuses:
  - Did not apply
  - Applied
  - Interview
  - Offer
  - Rejected

### Search and Organization

- Search applications by company name.
- Filter applications by status.
- View application statistics.
- View upcoming deadlines in chronological order.
- Receive visual warnings for deadlines within seven days.

### Authentication and Data Storage

- Create an account using an email and password.
- Sign in and sign out.
- Use the application in guest mode without registration.
- Save guest applications using browser localStorage.
- Save authenticated users' applications using Supabase.
- Access cloud-saved applications across different devices.
- Automatically restore authentication sessions.

Guest applications and account applications are stored separately.

## Technologies Used

| Technology | Purpose |
|---|---|
| TypeScript | Application logic, type safety, and data management |
| HTML | Website structure |
| CSS | Styling and responsive design |
| DOM API | Dynamic user interface and event handling |
| localStorage | Browser-based data persistence |
| Supabase | Authentication and cloud database |
| PostgreSQL | Database management |
| Vite | Development server and production build |
| Render | Website deployment |
| Git and GitHub | Version control |



## How It Works

The application uses two storage methods depending on the user's authentication status.

**Guest mode:** Applications are saved in the browser using localStorage and remain available after refreshing the page.

**Authenticated mode:** Applications are saved in a Supabase PostgreSQL database and associated with the authenticated user.

A shared StorageService interface allows the application to use either storage method without changing its main application management logic.

Supabase Authentication handles account creation, login, password security, and session management. The TypeScript frontend handles user interaction, validation, authentication responses, and interface updates.

## Installation and Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

To enable authentication and cloud storage, create a `.env` file in the project root:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
```

Configure the applications table and Row Level Security policies in your Supabase project using the provided SQL migration.

Without Supabase configuration, the application supports guest mode.

### 3. Start the development server

```bash
npm run dev
```

Open the local URL displayed in the terminal.

### 4. Build for production

```bash
npm run build
```

The production build is generated in the `dist` directory.

### 5. Preview the production build

```bash
npm run preview
```

## Security

- Authentication is managed through Supabase.
- Passwords are not stored directly by the application.
- Row Level Security policies are intended to restrict database access to each user's own applications.
- Environment configuration is excluded from version control.
- Only the Supabase publishable key is used on the frontend.

## Programming Concepts

This project demonstrates several TypeScript and software development concepts:

- Static typing
- Interfaces and union types
- Type guards
- Modules, imports, and exports
- Event-driven programming
- DOM manipulation
- Asynchronous programming
- Promises and async/await
- Error handling
- Separation of concerns
- Storage abstraction
- API integration

## Future Improvements

- Optional migration of guest applications to user accounts.
- Email reminders for upcoming deadlines.
- Application sorting and advanced filters.
- CSV export.
- Application progress visualization.
- Password recovery.

## Author

Mirada 



Computer Science and Mathematics

Programming Languages — CS 330 Final Project
