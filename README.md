# Customer Management

A simple customer module demo built with Django REST Framework, PostgreSQL, and React.

## Features

- Add, view, and update customers
- Activate or deactivate customers
- Search and filter customers
- Validate Indian mobile numbers and Gmail addresses
- Delete customers

## Run locally

Backend:

```powershell
cd mysite
py manage.py migrate
py manage.py runserver



Frontend:

cd customer-frontend
npm install
npm run dev