(() => {
  const form = document.getElementById('reservationForm');
  const formMessage = document.getElementById('formMessage');
  const bookingConfirmation = document.getElementById('bookingConfirmation');
  const confirmationDetails = document.getElementById('confirmationDetails');
  const btnNewReservation = document.getElementById('btnNewReservation');
  const btnSubmitBooking = document.getElementById('btnSubmitBooking');
  const btnRefreshTables = document.getElementById('btnRefreshTables');

  const inputName = document.getElementById('resName');
  const inputEmail = document.getElementById('resEmail');
  const inputPhone = document.getElementById('resPhone');
  const inputDate = document.getElementById('resDate');
  const inputTime = document.getElementById('resTime');
  const inputGuests = document.getElementById('resGuests');
  const selectTable = document.getElementById('resTable');

  const tablesGrid = document.getElementById('tablesGrid');
  const availabilitySlotLabel = document.getElementById('availabilitySlotLabel');

  const DEFAULT_TABLES = [
    { tableNumber: 1, label: 'Table 1', capacity: 2, zone: 'Window Side', isAvailable: true },
    { tableNumber: 2, label: 'Table 2', capacity: 2, zone: 'Window Side', isAvailable: true },
    { tableNumber: 3, label: 'Table 3', capacity: 4, zone: 'Main Dining Hall', isAvailable: true },
    { tableNumber: 4, label: 'Table 4', capacity: 4, zone: 'Main Dining Hall', isAvailable: true },
    { tableNumber: 5, label: 'Table 5', capacity: 4, zone: 'Main Dining Hall', isAvailable: true },
    { tableNumber: 6, label: 'Table 6', capacity: 4, zone: 'Garden View', isAvailable: true },
    { tableNumber: 7, label: 'Table 7', capacity: 6, zone: 'Garden View', isAvailable: true },
    { tableNumber: 8, label: 'Table 8', capacity: 6, zone: 'Family Lounge', isAvailable: true },
    { tableNumber: 9, label: 'Table 9', capacity: 8, zone: 'Family Lounge', isAvailable: true },
    { tableNumber: 10, label: 'Table 10', capacity: 10, zone: 'Royal Majlis', isAvailable: true },
  ];

  let currentTables = [...DEFAULT_TABLES];
  let selectedTableNumber = null;
  let isLoadingAvailability = false;

  function getTodayLocalISO() {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  function getDefaultDateTime() {
    const now = new Date();
    const minutesNow = now.getHours() * 60 + now.getMinutes();

    // Default to 19:00 if it's before 18:30
    if (minutesNow <= 18 * 60 + 30) {
      return { date: getTodayLocalISO(), time: '19:00' };
    }

    // Round up to next 30-minute slot + 30 min buffer
    const nextSlot = Math.ceil((minutesNow + 30) / 30) * 30;
    if (nextSlot <= 23 * 60 + 30) {
      const hh = String(Math.floor(nextSlot / 60)).padStart(2, '0');
      const mm = String(nextSlot % 60).padStart(2, '0');
      return { date: getTodayLocalISO(), time: `${hh}:${mm}` };
    }

    // Past 23:00 -> default to tomorrow at 19:00
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const yyyy = tomorrow.getFullYear();
    const mm = String(tomorrow.getMonth() + 1).padStart(2, '0');
    const dd = String(tomorrow.getDate()).padStart(2, '0');
    return { date: `${yyyy}-${mm}-${dd}`, time: '19:00' };
  }

  function showMessage(text, type = 'error') {
    formMessage.textContent = text;
    formMessage.className = `reservation-alert ${type}`;
    formMessage.hidden = false;
  }

  function clearMessage() {
    formMessage.hidden = true;
    formMessage.textContent = '';
  }

  function formatDisplayTime(timeStr) {
    if (!timeStr || !timeStr.includes(':')) return timeStr;
    const [hStr, mStr] = timeStr.split(':');
    const h = Number(hStr);
    const suffix = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    return `${hour12}:${mStr} ${suffix}`;
  }

  function syncTableSelectOptions() {
    const prevValue = selectedTableNumber ? String(selectedTableNumber) : '';
    selectTable.innerHTML = '<option value="" disabled>Select an available table</option>';

    currentTables.forEach((table) => {
      const option = document.createElement('option');
      option.value = String(table.tableNumber);
      option.disabled = !table.isAvailable;
      option.textContent = table.isAvailable
        ? `${table.label} (${table.zone} - Up to ${table.capacity} guests)`
        : `${table.label} (Reserved)`;
      selectTable.appendChild(option);
    });

    const selectedStillAvailable = currentTables.some(
      (t) => String(t.tableNumber) === prevValue && t.isAvailable
    );

    if (selectedStillAvailable) {
      selectTable.value = prevValue;
    } else {
      selectedTableNumber = null;
      selectTable.value = '';
    }
  }

  function renderTablesGrid() {
    tablesGrid.innerHTML = '';

    currentTables.forEach((table) => {
      const isSelected = selectedTableNumber === table.tableNumber && table.isAvailable;
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'table-tile';

      if (!table.isAvailable) {
        tile.classList.add('reserved');
        tile.disabled = true;
        tile.setAttribute('aria-disabled', 'true');
      } else if (isSelected) {
        tile.classList.add('available', 'selected');
      } else {
        tile.classList.add('available');
      }

      const statusText = !table.isAvailable ? 'Reserved' : isSelected ? 'Selected' : 'Available';
      const statusClass = !table.isAvailable ? 'reserved' : isSelected ? 'selected' : 'available';

      const top = document.createElement('div');
      top.className = 'table-tile-top';

      const nameEl = document.createElement('span');
      nameEl.className = 'table-tile-name';
      nameEl.textContent = table.label;

      const badge = document.createElement('span');
      badge.className = `table-status-badge ${statusClass}`;
      badge.textContent = statusText;

      top.appendChild(nameEl);
      top.appendChild(badge);

      const meta = document.createElement('div');
      meta.className = 'table-tile-meta';
      meta.textContent = `${table.zone} • Up to ${table.capacity} Guests`;

      tile.appendChild(top);
      tile.appendChild(meta);

      if (table.isAvailable) {
        tile.addEventListener('click', () => {
          selectedTableNumber = table.tableNumber;
          selectTable.value = String(table.tableNumber);
          clearMessage();
          renderTablesGrid();
        });
      }

      tablesGrid.appendChild(tile);
    });
  }

  async function fetchAvailability() {
    const dateVal = inputDate.value;
    const timeVal = inputTime.value;

    if (!dateVal || !timeVal) {
      availabilitySlotLabel.textContent = 'Select a date and time to view live table availability.';
      renderTablesGrid();
      syncTableSelectOptions();
      return;
    }

    if (isLoadingAvailability) return;
    isLoadingAvailability = true;
    btnRefreshTables.disabled = true;
    availabilitySlotLabel.textContent = `Checking live availability for ${dateVal} at ${formatDisplayTime(timeVal)}...`;

    try {
      const params = new URLSearchParams({ date: dateVal, time: timeVal });
      const response = await fetch(`/api/availability?${params.toString()}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        availabilitySlotLabel.textContent = data.message || 'Unable to load availability.';
        if (response.status === 400 || response.status === 429) {
          showMessage(data.message || 'Please check your selected date and time.', 'error');
        }
        return;
      }

      currentTables = Array.isArray(data.tables) && data.tables.length === 10
        ? data.tables
        : [...DEFAULT_TABLES];

      const availableCount = currentTables.filter((t) => t.isAvailable).length;
      availabilitySlotLabel.textContent =
        `${availableCount} of 10 tables available on ${dateVal} at ${formatDisplayTime(timeVal)}`;

      syncTableSelectOptions();
      renderTablesGrid();
    } catch {
      availabilitySlotLabel.textContent = 'Could not reach reservation server. Please try again.';
    } finally {
      isLoadingAvailability = false;
      btnRefreshTables.disabled = false;
    }
  }

  function renderConfirmation(reservation) {
    confirmationDetails.innerHTML = '';

    const rows = [
      ['Booking Code', reservation.bookingCode],
      ['Customer Name', reservation.customerName],
      ['Email Address', reservation.customerEmail],
      ['Phone Number', reservation.customerPhone],
      ['Table Assigned', `Table ${reservation.tableNumber}`],
      ['Reservation Date', reservation.reservationDate],
      ['Reservation Time', formatDisplayTime(reservation.reservationTime)],
      ['Number of Guests', `${reservation.guests} ${Number(reservation.guests) === 1 ? 'Person' : 'People'}`],
      ['Status', 'Confirmed'],
    ];

    rows.forEach(([label, value]) => {
      const row = document.createElement('div');
      row.className = 'confirmation-row';

      const labelEl = document.createElement('span');
      labelEl.textContent = label;

      const valueEl = document.createElement('strong');
      valueEl.textContent = value;

      row.appendChild(labelEl);
      row.appendChild(valueEl);
      confirmationDetails.appendChild(row);
    });

    form.hidden = true;
    bookingConfirmation.hidden = false;
  }

  function validateClientInputs() {
    const name = inputName.value.trim();
    const email = inputEmail.value.trim();
    const phoneDigits = inputPhone.value.replace(/\D/g, '');
    const dateVal = inputDate.value;
    const timeVal = inputTime.value;
    const guestsVal = Number(inputGuests.value);
    const tableVal = Number(selectTable.value);

    if (name.length < 2) {
      return 'Please enter your full name (at least 2 characters).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return 'Please enter a valid email address.';
    }
    if (phoneDigits.length < 10 || phoneDigits.length > 15) {
      return 'Please enter a valid phone number (10 to 15 digits).';
    }
    if (!dateVal) {
      return 'Please select a reservation date.';
    }
    if (!timeVal || timeVal < '12:00' || timeVal > '23:30') {
      return 'Please select a reservation time between 12:00 PM and 11:30 PM.';
    }
    if (!Number.isInteger(guestsVal) || guestsVal < 1) {
      return 'Please select the number of guests.';
    }
    if (!Number.isInteger(tableVal) || tableVal < 1 || tableVal > 10) {
      return 'Please select an available table (Table 1 to Table 10).';
    }
    return null;
  }

  selectTable.addEventListener('change', () => {
    const val = Number(selectTable.value);
    selectedTableNumber = Number.isInteger(val) && val >= 1 && val <= 10 ? val : null;
    clearMessage();
    renderTablesGrid();
  });

  inputDate.addEventListener('change', () => {
    clearMessage();
    fetchAvailability();
  });

  inputTime.addEventListener('change', () => {
    clearMessage();
    fetchAvailability();
  });

  btnRefreshTables.addEventListener('click', () => {
    clearMessage();
    fetchAvailability();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearMessage();

    const clientError = validateClientInputs();
    if (clientError) {
      showMessage(clientError, 'error');
      return;
    }

    btnSubmitBooking.disabled = true;
    btnSubmitBooking.textContent = 'Confirming Reservation...';

    try {
      const response = await fetch('/api/reservations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          customerName: inputName.value.trim(),
          customerEmail: inputEmail.value.trim(),
          customerPhone: inputPhone.value.trim(),
          reservationDate: inputDate.value,
          reservationTime: inputTime.value,
          guests: Number(inputGuests.value),
          tableNumber: Number(selectTable.value),
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        showMessage(data.message || 'Unable to confirm your reservation.', 'error');
        await fetchAvailability();
        return;
      }

      selectedTableNumber = null;
      renderConfirmation(data.reservation);
      await fetchAvailability();
    } catch {
      showMessage('Network error while submitting your reservation. Please try again.', 'error');
    } finally {
      btnSubmitBooking.disabled = false;
      btnSubmitBooking.textContent = 'Confirm Booking';
    }
  });

  btnNewReservation.addEventListener('click', () => {
    bookingConfirmation.hidden = true;
    form.hidden = false;
    form.reset();
    const defaults = getDefaultDateTime();
    inputDate.value = defaults.date;
    inputTime.value = defaults.time;
    selectedTableNumber = null;
    clearMessage();
    fetchAvailability();
  });

  // Initialize defaults on page load
  const defaults = getDefaultDateTime();
  inputDate.min = getTodayLocalISO();
  inputDate.value = defaults.date;
  inputTime.value = defaults.time;
  renderTablesGrid();
  syncTableSelectOptions();
  fetchAvailability();
})();
