// ===== State & Storage Keys =====
const TASKS_STORAGE_KEY = "myTasks_tasks";
const THEME_STORAGE_KEY = "myTasks_theme";

let tasks = [];
let currentFilter = "all";
let editingTaskId = null;
let pendingDeleteId = null;
let lastAddedTaskId = null;

// ===== DOM Elements =====
const taskForm = document.getElementById("task-form");
const taskInput = document.getElementById("task-input");
const prioritySelect = document.getElementById("priority-select");
const dueDateInput = document.getElementById("due-date-input");
const formError = document.getElementById("form-error");

const taskList = document.getElementById("task-list");
const emptyState = document.getElementById("empty-state");
const emptyTitle = document.getElementById("empty-title");
const emptySubtitle = document.getElementById("empty-subtitle");

const totalCountEl = document.getElementById("total-count");
const completedCountEl = document.getElementById("completed-count");
const pendingCountEl = document.getElementById("pending-count");

const filterButtons = document.querySelectorAll(".filter-btn");
const themeToggleBtn = document.getElementById("theme-toggle");

const confirmModal = document.getElementById("confirm-modal");
const cancelDeleteBtn = document.getElementById("cancel-delete-btn");
const confirmDeleteBtn = document.getElementById("confirm-delete-btn");

// Load tasks from Local Storage safely with a fallback to an empty array.
const loadTasks = () => {
  try {
    const saved = localStorage.getItem(TASKS_STORAGE_KEY);
    if (!saved) {
      return [];
    }
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
};

// Save the current tasks array to Local Storage.
const saveTasks = () => {
  localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
};

// Format a YYYY-MM-DD date string into a readable format like "Apr 25, 2025".
const formatDate = (dateString) => {
  if (!dateString) {
    return "No due date";
  }
  const parts = dateString.split("-");
  if (parts.length !== 3) {
    return dateString;
  }
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const dateObj = new Date(year, month, day);

  return dateObj.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
};

// Check whether a date string is earlier than today's local date.
const isOverdue = (dateString) => {
  if (!dateString) {
    return false;
  }
  const today = new Date();
  const todayStr = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0")
  ].join("-");

  return dateString < todayStr;
};

// Update the Total, Completed, and Pending counters in the stats cards.
const updateCounts = () => {
  const total = tasks.length;
  const completed = tasks.filter((task) => task.completed).length;
  const pending = total - completed;

  totalCountEl.textContent = total;
  completedCountEl.textContent = completed;
  pendingCountEl.textContent = pending;
};

// Add a new task from the form inputs, validate text, save, and re-render.
const addTask = () => {
  const text = taskInput.value.trim();

  if (!text) {
    formError.textContent = "Please enter a task before adding.";
    taskInput.focus();
    return;
  }

  formError.textContent = "";

  const newTask = {
    id: Date.now(),
    text,
    priority: prioritySelect.value,
    dueDate: dueDateInput.value,
    completed: false
  };

  tasks.push(newTask);
  lastAddedTaskId = newTask.id;
  saveTasks();

  taskInput.value = "";
  taskInput.focus();

  updateCounts();
  renderTasks();
};

// Toggle a task's completed status by its id.
const toggleTask = (id) => {
  const target = tasks.find((task) => task.id === id);
  if (!target) {
    return;
  }

  target.completed = !target.completed;
  saveTasks();
  updateCounts();
  renderTasks();
};

// Enter inline edit mode for the selected task.
const editTask = (id) => {
  editingTaskId = id;
  renderTasks();

  const editInput = taskList.querySelector(".edit-input");
  if (editInput) {
    editInput.focus();
    editInput.setSelectionRange(editInput.value.length, editInput.value.length);
  }
};

// Save the updated text from inline editing and exit edit mode.
const saveEdit = (id) => {
  const editInput = taskList.querySelector(`.edit-input[data-id="${id}"]`);
  if (!editInput) {
    return;
  }

  const updatedText = editInput.value.trim();
  if (!updatedText) {
    editInput.focus();
    return;
  }

  const target = tasks.find((task) => task.id === id);
  if (target) {
    target.text = updatedText;
    saveTasks();
  }

  editingTaskId = null;
  renderTasks();
};

// Delete a task by id with a short fade-out animation.
const deleteTask = (id) => {
  const itemEl = taskList.querySelector(`.task-item[data-id="${id}"]`);

  const finalizeDelete = () => {
    tasks = tasks.filter((task) => task.id !== id);
    if (editingTaskId === id) {
      editingTaskId = null;
    }
    saveTasks();
    updateCounts();
    renderTasks();
  };

  if (itemEl) {
    itemEl.classList.add("removing");
    itemEl.addEventListener("animationend", finalizeDelete, { once: true });
  } else {
    finalizeDelete();
  }
};

// Change the active filter ("all", "pending", or "completed") and re-render.
const setFilter = (filter) => {
  currentFilter = filter;

  filterButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.filter === filter);
  });

  renderTasks();
};

// Toggle between light and dark mode and persist the choice in Local Storage.
const toggleTheme = () => {
  const isDark = document.body.classList.toggle("dark");
  themeToggleBtn.setAttribute("aria-pressed", String(isDark));
  localStorage.setItem(THEME_STORAGE_KEY, isDark ? "dark" : "light");
};

// Apply the saved theme preference on initial page load.
const loadTheme = () => {
  const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
  const isDark = savedTheme === "dark";
  document.body.classList.toggle("dark", isDark);
  themeToggleBtn.setAttribute("aria-pressed", String(isDark));
};

// Open the custom delete confirmation modal for a given task id.
const openDeleteModal = (id) => {
  pendingDeleteId = id;
  confirmModal.hidden = false;
  confirmDeleteBtn.focus();
};

// Close the custom delete confirmation modal.
const closeDeleteModal = () => {
  pendingDeleteId = null;
  confirmModal.hidden = true;
};

// Build a single task <li> element using safe textContent for user text.
const createTaskElement = (task) => {
  const li = document.createElement("li");
  li.className = "task-item";
  li.dataset.id = String(task.id);

  if (task.completed) {
    li.classList.add("completed");
  }
  if (task.id === lastAddedTaskId) {
    li.classList.add("adding");
  }

  // Checkbox
  const checkboxLabel = document.createElement("label");
  checkboxLabel.className = "task-checkbox-label";

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "task-checkbox";
  checkbox.checked = task.completed;
  checkbox.setAttribute("aria-label", `Mark "${task.text}" as completed`);

  const customBox = document.createElement("span");
  customBox.className = "checkbox-custom";
  customBox.innerHTML = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
      <polyline points="20 6 9 17 4 12"></polyline>
    </svg>
  `;

  checkboxLabel.appendChild(checkbox);
  checkboxLabel.appendChild(customBox);

  // Title or inline edit input
  const titleWrap = document.createElement("div");
  titleWrap.className = "task-title-wrap";

  if (editingTaskId === task.id) {
    const editInput = document.createElement("input");
    editInput.type = "text";
    editInput.className = "edit-input";
    editInput.value = task.text;
    editInput.dataset.id = String(task.id);
    editInput.setAttribute("aria-label", "Edit task title");
    titleWrap.appendChild(editInput);
  } else {
    const titleSpan = document.createElement("span");
    titleSpan.className = "task-title";
    titleSpan.textContent = task.text;
    titleWrap.appendChild(titleSpan);
  }

  // Priority badge
  const badge = document.createElement("span");
  badge.className = `priority-badge priority-${task.priority}`;
  badge.textContent = task.priority;

  // Due date with calendar icon
  const dateSpan = document.createElement("span");
  dateSpan.className = "task-date";
  if (!task.completed && isOverdue(task.dueDate)) {
    dateSpan.classList.add("overdue");
  }
  dateSpan.innerHTML = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
      <line x1="16" y1="2" x2="16" y2="6"></line>
      <line x1="8" y1="2" x2="8" y2="6"></line>
      <line x1="3" y1="10" x2="21" y2="10"></line>
    </svg>
  `;
  const dateText = document.createElement("span");
  dateText.textContent = formatDate(task.dueDate);
  dateSpan.appendChild(dateText);

  // Action buttons
  const actionsDiv = document.createElement("div");
  actionsDiv.className = "task-actions";

  if (editingTaskId === task.id) {
    const saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.className = "action-btn save-btn";
    saveBtn.textContent = "Save";
    actionsDiv.appendChild(saveBtn);
  } else {
    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "action-btn edit-btn";
    editBtn.textContent = "Edit";
    actionsDiv.appendChild(editBtn);
  }

  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.className = "action-btn delete-btn";
  deleteBtn.textContent = "Delete";
  actionsDiv.appendChild(deleteBtn);

  li.appendChild(checkboxLabel);
  li.appendChild(titleWrap);
  li.appendChild(badge);
  li.appendChild(dateSpan);
  li.appendChild(actionsDiv);

  return li;
};

// Clear and rebuild the task list using the active filter and earliest-first due date sort.
const renderTasks = () => {
  taskList.innerHTML = "";

  const filteredTasks = tasks
    .filter((task) => {
      if (currentFilter === "pending") {
        return !task.completed;
      }
      if (currentFilter === "completed") {
        return task.completed;
      }
      return true;
    })
    .sort((a, b) => {
      if (!a.dueDate && !b.dueDate) {
        return a.id - b.id;
      }
      if (!a.dueDate) {
        return 1;
      }
      if (!b.dueDate) {
        return -1;
      }
      return a.dueDate.localeCompare(b.dueDate);
    });

  if (filteredTasks.length === 0) {
    emptyState.hidden = false;
    if (tasks.length === 0) {
      emptyTitle.textContent = "No tasks yet";
      emptySubtitle.textContent = "Add your first task above to get started!";
    } else {
      emptyTitle.textContent = `No ${currentFilter} tasks`;
      emptySubtitle.textContent = "Try switching filters or adding a new task.";
    }
    lastAddedTaskId = null;
    return;
  }

  emptyState.hidden = true;
  filteredTasks.map((task) => createTaskElement(task)).forEach((item) => {
    taskList.appendChild(item);
  });

  lastAddedTaskId = null;
};

// Set the date picker default to today's date so new tasks always have a ready due date.
const setDefaultDueDate = () => {
  const today = new Date();
  const todayStr = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0")
  ].join("-");
  dueDateInput.value = todayStr;
};

// ===== Event Listeners =====
taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  addTask();
});

taskInput.addEventListener("input", () => {
  if (formError.textContent && taskInput.value.trim()) {
    formError.textContent = "";
  }
});

filterButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    setFilter(btn.dataset.filter);
  });
});

themeToggleBtn.addEventListener("click", toggleTheme);

// Event delegation for task list actions (toggle, edit, save, delete).
taskList.addEventListener("click", (event) => {
  const itemEl = event.target.closest(".task-item");
  if (!itemEl) {
    return;
  }

  const taskId = Number(itemEl.dataset.id);

  if (event.target.classList.contains("edit-btn")) {
    editTask(taskId);
  } else if (event.target.classList.contains("save-btn")) {
    saveEdit(taskId);
  } else if (event.target.classList.contains("delete-btn")) {
    openDeleteModal(taskId);
  }
});

taskList.addEventListener("change", (event) => {
  if (!event.target.classList.contains("task-checkbox")) {
    return;
  }
  const itemEl = event.target.closest(".task-item");
  if (itemEl) {
    toggleTask(Number(itemEl.dataset.id));
  }
});

taskList.addEventListener("keydown", (event) => {
  if (!event.target.classList.contains("edit-input")) {
    return;
  }
  const taskId = Number(event.target.dataset.id);
  if (event.key === "Enter") {
    event.preventDefault();
    saveEdit(taskId);
  } else if (event.key === "Escape") {
    editingTaskId = null;
    renderTasks();
  }
});

cancelDeleteBtn.addEventListener("click", closeDeleteModal);

confirmDeleteBtn.addEventListener("click", () => {
  if (pendingDeleteId !== null) {
    const idToDelete = pendingDeleteId;
    closeDeleteModal();
    deleteTask(idToDelete);
  }
});

confirmModal.addEventListener("click", (event) => {
  if (event.target === confirmModal) {
    closeDeleteModal();
  }
});

// ===== Initialize App =====
const initApp = () => {
  loadTheme();
  setDefaultDueDate();
  tasks = loadTasks();
  updateCounts();
  renderTasks();
};

initApp();
