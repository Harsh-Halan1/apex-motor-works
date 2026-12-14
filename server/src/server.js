import express from 'express';
import { configureApp } from './app.js';

const port = Number(process.env.PORT || 3001);
const app = configureApp(express());
app.listen(port, () => console.log(`Apex Motor Works API listening on http://localhost:${port}`));
