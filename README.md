\# BizFlow AI — Autonomous Business Workflow Agent



BizFlow AI is an AI-inspired workflow automation prototype designed to demonstrate how customer requests can be processed through structured workflows, approval gates, simulated business tools, and audit logging.



\## Features



\- Customer request and task management

\- Workflow classification and processing

\- Simulated business tool execution

\- Approval gating for high-value actions

\- Task persistence using PostgreSQL

\- Audit logs and execution history

\- Dashboard for monitoring workflow status



\## Tech Stack



\*\*Frontend\*\*

\- Next.js 16

\- React 19

\- TypeScript

\- Tailwind CSS

\- shadcn/ui



\*\*Backend\*\*

\- Python

\- FastAPI

\- SQLAlchemy

\- PostgreSQL

\- Supabase



\## Architecture



1\. User submits a business request.

2\. Backend processes and classifies the request.

3\. Workflow selects the relevant business tools.

4\. Approval checks determine whether an action can proceed.

5\. Execution results and audit events are recorded.

6\. The frontend displays task status and workflow history.



\## Project Structure



\- `app/` — Next.js application

\- `components/` — UI components

\- `backend/app/` — FastAPI application and workflow logic

\- `backend/tests/` — Backend tests

\- `backend/schema.sql` — Database schema



\## Demo Environment



This project currently runs as a prototype.



\- Business tool actions are simulated.

\- No real refunds, emails, or external business transactions are performed.

\- Live LLM integration and production deployment are not currently implemented.



\## Security



Never commit `.env` files, database passwords, or Supabase service-role keys.



Use `backend/.env.example` as a template for local configuration.



\## Author



\*\*Aditya Lad\*\*



Shree L. R. Tiwari College of Engineering



\---



Built as a project exploring Agentic AI and autonomous business workflow automation.

\## Application Screenshots



\### Dashboard

!\[BizFlow AI Dashboard](public/images/dashboard.png)



\### Create Task

!\[Create Task](public/images/create-task.png)



\### Tasks Management

!\[Tasks](public/images/tasks.png)



\### Human Approval

!\[Approvals](public/images/approvals.png)



\### Audit Logs

!\[Audit Logs](public/images/audit-logs.png)

