I have downloaded and opened the existing Zaika Restaurant website project. I need to upgrade it for my Vibe Coding course assignment.

IMPORTANT: First inspect the entire existing project, including all HTML, CSS, image and configuration files. Preserve the existing website design, layout, colors, images and functionality. Do not unnecessarily redesign or delete existing files.

PROJECT REQUIREMENTS:

1. DYNAMIC TABLE RESERVATION SYSTEM

- The restaurant has exactly 10 tables.
- Create a dynamic table availability system.
- Display all 10 tables.
- Show Available and Reserved status.
- Allow customers to select an available table.
- Update table availability automatically after a successful reservation.

2. CUSTOMER RESERVATION
   Create a reservation form with:

- Customer Name
- Email Address
- Phone Number
- Reservation Date
- Reservation Time
- Number of Guests
- Table Selection

3. ONE CUSTOMER, ONE TABLE

- A customer must not be able to reserve multiple tables for the same reservation date and time.
- Prevent duplicate reservations using customer email or phone number.
- Validate this rule on the backend, not only on the frontend.

4. PREVENT DOUBLE BOOKING

- Two customers must never reserve the same table for overlapping reservation times.
- Check table availability before confirming a reservation.
- Use database constraints or transactions to prevent simultaneous duplicate bookings.

5. DATABASE

- Set up Supabase with PostgreSQL for storing reservations.
- Save customer reservation information securely.
- Retrieve real-time table availability from the database.
- Never use localStorage as the main database.

6. RATE LIMITING

- Implement proper server-side rate limiting.
- Limit repeated reservation requests.
- Return HTTP 429 when the request limit is exceeded.
- Do not rely only on frontend JavaScript for rate limiting.

7. VALIDATION AND SECURITY

- Validate all customer inputs.
- Protect backend API endpoints.
- Never expose Supabase secret keys or service role keys in frontend code.
- Use environment variables for sensitive credentials.
- Show clear success and error messages.

8. USER INTERFACE

- Preserve the existing Zaika Restaurant design.
- Make the reservation page responsive.
- Display booking confirmation after successful reservation.
- Show unavailable tables clearly.
- Keep the website professional and user-friendly.

9. DEPLOYMENT

- Prepare the project for Vercel deployment.
- Configure backend API routes properly.
- Provide all required environment variable names.
- Provide clear deployment instructions.

WORKING INSTRUCTIONS:

- First analyze the existing project.
- Explain the required changes before implementing them.
- Implement the system step by step.
- Do not remove existing website pages.
- Test the complete reservation workflow.
- Fix errors before declaring the project complete.

My goal is to have a fully working dynamic restaurant reservation system, not just a visual demonstration.