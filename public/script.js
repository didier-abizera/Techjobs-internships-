// script.js
// This file handles what happens when the user searches for jobs.
// It talks to OUR server (not JSearch directly), gets the results,
// and shows them on the page as cards.

// Grab the HTML pieces I need to work with
const searchForm = document.getElementById('search-form');
const queryInput = document.getElementById('query-input');
const employmentFilter = document.getElementById('employment-filter');
const dateFilter = document.getElementById('date-filter');
const remoteFilter = document.getElementById('remote-filter');
const sortSelect = document.getElementById('sort-select');

const statusMessage = document.getElementById('status-message');
const resultsBox = document.getElementById('results');
const sortBar = document.getElementById('sort-bar');
const resultCount = document.getElementById('result-count');

// This will hold the jobs we got back, so we can re-sort them
// without asking the API again.
let currentJobs = [];

// Runs when the user submits the search form
searchForm.addEventListener('submit', function (event) {
  event.preventDefault(); // stops the page from refreshing
  searchForJobs();
});

// Runs when the user changes the sort dropdown
sortSelect.addEventListener('change', function () {
  const sortedJobs = sortJobs(currentJobs, sortSelect.value);
  showJobs(sortedJobs);
});

// When the page first loads, show some jobs right away
// so the user isn't staring at a blank page.
window.addEventListener('DOMContentLoaded', function () {
  queryInput.value = 'software developer jobs and internships';
  searchForJobs();
});

// Main function that asks our server for job data
async function searchForJobs() {
  const query = queryInput.value.trim();

  if (query === '') {
    return; // the "required" attribute on the input should stop this anyway
  }

  // Show a loading message and clear old results
  showStatus('Searching for jobs...');
  resultsBox.innerHTML = '';
  sortBar.classList.add('hidden');

  // Build the web address to call OUR backend (not JSearch directly)
  let url = '/api/jobs?query=' + encodeURIComponent(query);

  if (employmentFilter.value) {
    url += '&employment_type=' + employmentFilter.value;
  }
  if (dateFilter.value) {
    url += '&date_posted=' + dateFilter.value;
  }
  if (remoteFilter.checked) {
    url += '&remote_only=true';
  }

  try {
    const response = await fetch(url);
    const data = await response.json();

    // If our server sent back an error message, show it
    if (!response.ok) {
      showStatus(data.error || 'Something went wrong. Please try again.');
      return;
    }

    // JSearch puts the job list inside "data.data.jobs"
    const jobs = (data.data && data.data.jobs) || [];

    if (jobs.length === 0) {
      showStatus('No jobs found for that search. Try different words.');
      currentJobs = [];
      return;
    }

    // Save the jobs so the sort dropdown can reuse them
    currentJobs = jobs;

    hideStatus();
    sortBar.classList.remove('hidden');
    resultCount.textContent = jobs.length + ' jobs found';

    const sortedJobs = sortJobs(jobs, sortSelect.value);
    showJobs(sortedJobs);

  } catch (error) {
    // This runs if there is no internet, or the server did not respond
    showStatus('Could not reach the server. Check your connection and try again.');
  }
}

// Puts the job list on the page as cards
function showJobs(jobs) {
  resultsBox.innerHTML = '';

  for (let i = 0; i < jobs.length; i++) {
    const job = jobs[i];
    const card = buildJobCard(job);
    resultsBox.appendChild(card);
  }
}

// Builds one job card as an HTML element
function buildJobCard(job) {
  const card = document.createElement('div');
  card.className = 'job-card';

  const title = job.job_title || 'Job title not available';
  const company = job.employer_name || 'Unknown company';
  const location = job.job_location || (job.job_is_remote ? 'Remote' : 'Location not listed');
  const jobType = job.job_employment_type || 'Type not listed';
  const postedTime = job.job_posted_at || 'Date not listed';
  const applyLink = job.job_apply_link || '#';

  // Some jobs include a deadline, some do not.
  // We only show this row if the data actually has one.
  let deadlineRow = '';
  if (job.job_offer_expiration_datetime_utc) {
    const deadlineDate = job.job_offer_expiration_datetime_utc.split('T')[0];
    deadlineRow = '<div class="meta-row"><strong>Deadline:</strong> ' + escapeHtml(deadlineDate) + '</div>';
  }

  // Show a green "Internship" tag if this job is an internship
  let internTag = '';
  if (job.job_employment_types && job.job_employment_types.includes('INTERN')) {
    internTag = '<span class="intern-tag">Internship</span>';
  }

  card.innerHTML =
    '<h3>' + escapeHtml(title) + '</h3>' +
    '<div class="meta-row"><strong>Company:</strong> ' + escapeHtml(company) + '</div>' +
    '<div class="meta-row"><strong>Location:</strong> ' + escapeHtml(location) + '</div>' +
    '<div class="meta-row"><strong>Type:</strong> ' + internTag + escapeHtml(jobType) + '</div>' +
    '<div class="meta-row"><strong>Posted:</strong> ' + escapeHtml(postedTime) + '</div>' +
    deadlineRow +
    '<a class="apply-link" href="' + applyLink + '" target="_blank" rel="noopener">View &amp; Apply &rarr;</a>';

  return card;
}

// Sorts the jobs list based on what the user picked
function sortJobs(jobs, sortType) {
  // Make a copy so we do not mix up the original order
  const jobsCopy = jobs.slice();

  if (sortType === 'newest') {
    jobsCopy.sort(function (a, b) {
      const timeA = a.job_posted_at_timestamp || 0;
      const timeB = b.job_posted_at_timestamp || 0;
      return timeB - timeA; // newest first
    });
  }
  // If sortType is "relevance", we just leave the original order,
  // since that is the order JSearch already gave us.

  return jobsCopy;
}

// Shows a message in the status box (loading, error, or empty result)
function showStatus(message) {
  statusMessage.textContent = message;
  statusMessage.classList.remove('hidden');
}

// Hides the status box
function hideStatus() {
  statusMessage.classList.add('hidden');
  statusMessage.textContent = '';
}

// Small helper to stop job titles/companies from breaking the page
// if they contain special characters like < or >
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}