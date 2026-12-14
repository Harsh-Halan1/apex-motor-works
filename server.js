import express from 'express';
import { configureApp } from './server/src/app.js';

const app = configureApp(express());

export default app;
