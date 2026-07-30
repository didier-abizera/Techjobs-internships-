// server.js
// This is the backend for my TechJobs & Internships app.
// It keeps my API key safe on the server, so the browser never sees it.

require('dotenv').config();
const express = require('express');
const fetch = require('node-fetch');

const app = express();
const PORT = process.env.PORT || 3000;

// This lets the browser load my HTML, CSS, and JS files
app.use(express.static('public'));

// This is the route my frontend will call to get job data.
// Example: /api/jobs?query=python developer
app.get('/api/jobs', async (req, res) => {
  // Get the search info sent from the frontend
  const query = req.query.query;
  const employmentType = req.query.employment_type;
  const remoteOnly = req.query.remote_only;
  const datePosted = req.query.date_posted;

  // If there is no search word, stop here and send an error
  if (!query || query.trim() === '') {
    res.status(400).json({ error: 'Please type something to search for.' });
    return;
  }

  // Build the web address we will send the request to
  let apiUrl = 'https://jsearch.p.rapidapi.com/search-v2?query=' + encodeURIComponent(query);
  apiUrl += '&num_pages=1';
  apiUrl += '&country=us';

  if (datePosted) {
    apiUrl += '&date_posted=' + datePosted;
  } else {
    apiUrl += '&date_posted=all';
  }

  if (employmentType) {
    apiUrl += '&employment_types=' + employmentType;
  }

  if (remoteOnly === 'true') {
    apiUrl += '&work_from_home=true';
  }

  // Now try to call the JSearch API
  try {
    const response = await fetch(apiUrl, {
      headers: {
        'x-rapidapi-host': 'jsearch.p.rapidapi.com',
        'x-rapidapi-key': process.env.RAPIDAPI_KEY
      }
    });

    // If something went wrong with the request, tell the frontend
    if (!response.ok) {
      res.status(response.status).json({
        error: 'The job search service had a problem. Please try again in a bit.'
      });
      return;
    }

    // Everything worked, so send the job data back to the frontend
    const data = await response.json();
    res.json(data);

  } catch (error) {
    // This runs if the internet connection fails or something crashes
    console.log('Error talking to JSearch:', error.message);
    res.status(500).json({
      error: 'Could not reach the job search service right now.'
    });
  }
});

// Start the server
app.listen(PORT, function () {
  console.log('TechJobs & Internships is running at http://localhost:' + PORT);
});