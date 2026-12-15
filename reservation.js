(() => {
  const form = document.getElementById('reservationForm');
  const formMessage = document.getElementById('formMessage');
  const bookingConfirmation = document.getElementById('bookingConfirmation');
  const confirmationDetails = document.getElementById('confirmationDetails');
  const btnNewReservation = document.getElementById('btnNewReservation');
  const btnSubmitBooking = document.getElementById('btnSubmitBooking');
  const btnRefreshTables = document.getElementById('btnRefreshTables');

  const inputName = document.getElementById('resName');
  const inputPhone = document.getElementById('resPhone');
  const inputEmail = document.getElementById('resEmail');
  const inputDate = document.getElementById('resDate');
  const inputStartTime = document.getElementById('resStartTime');
  const inputEndTime = document.getElementById('resEndTime');
  const inputRemarks = document.getElementById('resRemarks');
  const inputGuests = document.getElementById('resGuests');
  const inputCustomGuests = document.getElementById('resCustomGuests');
  const normalGuestsGroup = document.getElementById('normalGuestsGroup');
  const customGuestsGroup = document.getElementById('customGuestsGroup');
  const specialArrangementNote = document.getElementById('specialArrangementNote');
  const bookingTypeRadios = document.querySelectorAll('input[name="booking_type"]');
  const selectTable = document.getElementById('resTable');

  const tablesGrid = document.getElementById('tablesGrid');
  const availabilitySlotLabel = document.getElementById('availabilitySlotLabel');

  const DEFAULT_TABLES = [
    { id: 1, tableNumber: 1, label: 'Table 1', capacity: 2, zone: 'Window Side', status: 'available', isAvailable: true, statusNote: 'Available now' },
    { id: 2, tableNumber: 2, label: 'Table 2', capacity: 2, zone: 'Window Side', status: 'available', isAvailable: true, statusNote: 'Available now' },
    { id: 3, tableNumber: 3, label: 'Table 3', capacity: 4, zone: 'Main Dining Hall', status: 'available', isAvailable: true, statusNote: 'Available now' },
    { id: 4, tableNumber: 4, label: 'Table 4', capacity: 4, zone: 'Main Dining Hall', status: 'available', isAvailable: true, statusNote: 'Available now' },
    { id: 5, tableNumber: 5, label: 'Table 5', capacity: 4, zone: 'Main Dining Hall', status: 'available', isAvailable: true, statusNote: 'Available now' },
    { id: 6, tableNumber: 6, label: 'Table 6', capacity: 4, zone: 'Garden View', status: 'available', isAvailable: true, statusNote: 'Available now' },
    { id: 7, tableNumber: 7, label: 'Table 7', capacity: 6, zone: 'Garden View', status: 'available', isAvailable: true, statusNote: 'Available now' },
    { id: 8, tableNumber: 8, label: 'Table 8', capacity: 6, zone: 'Family Lounge', status: 'available', isAvailable: true, statusNote: 'Available now' },
    { id: 9, tableNumber: 9, label: 'Table 9', capacity: 8, zone: 'Family Lounge', status: 'available', isAvailable: true, statusNote: 'Available now' },
    { id: 10, tableNumber: 10, label: 'Table 10', capacity: 8, zone: 'Royal Majlis', status: 'available', isAvailable: true, statusNote: 'Available now' },
  ];

  let currentTables = [...DEFAULT_TABLES];
  let selectedTableIds = [];
  let isLoadingAvailability = false;

  function getTodayLocalISO() {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  function addMinutesToTime(timeStr, minsToAdd) {
    const [hh, mm] = timeStr.split(':').map(Number);
    const total = hh * 60 + mm + minsToAdd;
    const capped = Math.min(total, 23 * 60 + 59);
    const outH = String(Math.floor(capped / 60)).padStart(2, '0');
    const outM = String(capped % 60).padStart(2, '0');
    return `${outH}:${outM}`;
  }

  function getDefaultDateTime() {
    const now = new Date();
    const minutesNow = now.getHours() * 60 + now.getMinutes();

    if (minutesNow <= 18 * 60 + 30) {
      return { date: getTodayLocalISO(), startTime: '19:00', endTime: '20:30' };
    }

    const nextSlot = Math.ceil((minutesNow + 30) / 30) * 30;
    if (nextSlot <= 23 * 60) {
      const hh = String(Math.floor(nextSlot / 60)).padStart(2, '0');
      const mm = String(nextSlot % 60).padStart(2, '0');
      const startTime = `${hh}:${mm}`;
      return { date: getTodayLocalISO(), startTime, endTime: addMinutesToTime(startTime, 90) };
    }

    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const yyyy = tomorrow.getFullYear();
    const mm = String(tomorrow.getMonth() + 1).padStart(2, '0');
    const dd = String(tomorrow.getDate()).padStart(2, '0');
    return { date: `${yyyy}-${mm}-${dd}`, startTime: '19:00', endTime: '20:30' };
  }

  function getBookingType() {
    const checked = document.querySelector('input[name="booking_type"]:checked');
    return checked ? checked.value : 'normal';
  }

  function getGuestsCount() {
    if (getBookingType() === 'custom') {
      return Number(inputCustomGuests.value);
    }
    return Number(inputGuests.value);
  }

  function isCombinedMode() {
    return getBookingType() === 'custom' && getGuestsCount() > 8;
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

  function updateBookingTypeUI() {
    const isCustom = getBookingType() === 'custom';
    normalGuestsGroup.hidden = isCustom;
    customGuestsGroup.hidden = !isCustom;

    if (!isCustom) {
      specialArrangementNote.hidden = true;
      if (selectedTableIds.length > 1) {
        selectedTableIds = [selectedTableIds[0]];
      }
    } else {
      const guests = getGuestsCount();
      specialArrangementNote.hidden = !(guests > 8);
      if (guests <= 8 && selectedTableIds.length > 1) {
        selectedTableIds = [selectedTableIds[0]];
      }
    }
    syncTableSelectOptions();
    renderTablesGrid();
  }

  function syncTableSelectOptions() {
    selectTable.innerHTML = '<option value="" disabled>Select an available table</option>';

    currentTables.forEach((table) => {
      const option = document.createElement('option');
      option.value = String(table.id || table.tableNumber);
      option.disabled = !table.isAvailable;
      if (table.isAvailable) {
        option.textContent = `${table.label} (${table.zone} - ${table.capacity} seats)`;
      } else {
        const label = table.status === 'booked' ? 'Booked' : 'Reserved';
        option.textContent = `${table.label} (${label})`;
      }
      selectTable.appendChild(option);
    });

    // Keep only still-available selected tables
    selectedTableIds = selectedTableIds.filter((id) =>
      currentTables.some((t) => Number(t.id || t.tableNumber) === Number(id) && t.isAvailable)
    );

    if (selectedTableIds.length > 0) {
      selectTable.value = String(selectedTableIds[0]);
    } else {
      selectTable.value = '';
    }
  }

  function renderTablesGrid() {
    tablesGrid.innerHTML = '';

    currentTables.forEach((table) => {
      const tid = Number(table.id || table.tableNumber);
      const isSelected = selectedTableIds.includes(tid) && table.isAvailable;
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'table-tile';

      if (!table.isAvailable) {
        const cls = table.status === 'booked' ? 'booked' : 'reserved';
        tile.classList.add(cls);
        tile.disabled = true;
        tile.setAttribute('aria-disabled', 'true');
      } else if (isSelected) {
        tile.classList.add('available', 'selected');
      } else {
        tile.classList.add('available');
      }

      let statusText = 'Available';
      let statusClass = 'available';
      if (!table.isAvailable) {
        statusText = table.status === 'booked' ? 'Booked' : 'Reserved';
        statusClass = table.status === 'booked' ? 'booked' : 'reserved';
      } else if (isSelected) {
        statusText = 'Selected';
        statusClass = 'selected';
      }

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
      meta.textContent = `${table.zone} • ${table.capacity} Seats`;

      const note = document.createElement('div');
      note.className = 'table-tile-note';
      note.textContent = table.statusNote || (table.isAvailable ? 'Available now' : statusText);

      tile.appendChild(top);
      tile.appendChild(meta);
      tile.appendChild(note);

      if (table.lastCustomerRemarks) {
        const remarksEl = document.createElement('div');
        remarksEl.className = 'table-tile-remarks';
        remarksEl.textContent = `Last Remarks: ${table.lastCustomerRemarks}`;
        tile.appendChild(remarksEl);
      }

      if (table.isAvailable) {
        tile.addEventListener('click', () => {
          clearMessage();
          if (isCombinedMode()) {
            if (selectedTableIds.includes(tid)) {
              selectedTableIds = selectedTableIds.filter((id) => id !== tid);
            } else {
              selectedTableIds.push(tid);
            }
          } else {
            selectedTableIds = [tid];
          }
          selectTable.value = selectedTableIds.length > 0 ? String(selectedTableIds[0]) : '';
          renderTablesGrid();
        });
      }

      tablesGrid.appendChild(tile);
    });
  }

  async function fetchAvailability() {
    const dateVal = inputDate.value;
    const startVal = inputStartTime.value;
    const endVal = inputEndTime.value;

    if (!dateVal || !startVal) {
      availabilitySlotLabel.textContent = 'Select a date and time to view live table availability.';
      renderTablesGrid();
      syncTableSelectOptions();
      return;
    }

    if (isLoadingAvailability) return;
    isLoadingAvailability = true;
    btnRefreshTables.disabled = true;

    try {
      const params = new URLSearchParams({
        date: dateVal,
        start_time: startVal,
      });
      if (endVal && endVal > startVal) {
        params.set('end_time', endVal);
      }

      const response = await fetch(`check_availability.php?${params.toString()}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        availabilitySlotLabel.textContent = data.message || 'Unable to load availability.';
        return;
      }

      currentTables = Array.isArray(data.tables) && data.tables.length > 0
        ? data.tables
        : [...DEFAULT_TABLES];

      const availableCount = currentTables.filter((t) => t.isAvailable).length;
      const endDisplay = endVal ? ` - ${formatDisplayTime(endVal)}` : '';
      availabilitySlotLabel.textContent =
        `${availableCount} of ${currentTables.length} tables available on ${dateVal} (${formatDisplayTime(startVal)}${endDisplay})`;

      syncTableSelectOptions();
      renderTablesGrid();
    } catch {
      availabilitySlotLabel.textContent = 'Could not reach XAMPP server. Please check Apache & MySQL.';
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
      ['Phone Number', reservation.customerPhone],
      ['Table Assigned', typeof reservation.tableNumber === 'number' ? `Table ${reservation.tableNumber}` : reservation.tableNumber],
      ['Reservation Date', reservation.reservationDate],
      ['Time Slot', `${formatDisplayTime(reservation.startTime)} - ${formatDisplayTime(reservation.endTime)}`],
      ['Guests', `${reservation.guests} ${Number(reservation.guests) === 1 ? 'Person' : 'People'}`],
      ['Booking Type', reservation.bookingType === 'custom' ? 'Custom Party' : 'Normal'],
      ['Booked At (Micro)', reservation.bookedAtMicro],
      ['Status', reservation.status],
    ];

    if (reservation.specialNote) {
      rows.push(['Special Note', reservation.specialNote]);
    }
    if (reservation.lastCustomerRemarks) {
      rows.push(['Remarks', reservation.lastCustomerRemarks]);
    }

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
    const startVal = inputStartTime.value;
    const endVal = inputEndTime.value;
    const guestsVal = getGuestsCount();

    if (name.length < 2) {
      return 'Please enter your full name (at least 2 characters).';
    }
    if (phoneDigits.length < 10 || phoneDigits.length > 15) {
      return 'Please enter a valid phone number (10 to 15 digits).';
    }
    if (email !== '' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return 'Please enter a valid email address.';
    }
    if (!dateVal) {
      return 'Please select a reservation date.';
    }
    if (!startVal || startVal < '12:00' || startVal > '23:30') {
      return 'Please select a start time between 12:00 PM and 11:30 PM.';
    }
    if (!endVal || endVal <= startVal) {
      return 'End time must be after start time.';
    }
    if (!Number.isInteger(guestsVal) || guestsVal < 1) {
      return 'Please enter the number of guests.';
    }
    if (selectedTableIds.length === 0) {
      return 'Please select at least one available table from the grid or dropdown.';
    }
    return null;
  }

  bookingTypeRadios.forEach((radio) => {
    radio.addEventListener('change', () => {
      clearMessage();
      updateBookingTypeUI();
    });
  });

  inputCustomGuests.addEventListener('input', () => {
    updateBookingTypeUI();
  });

  selectTable.addEventListener('change', () => {
    const val = Number(selectTable.value);
    selectedTableIds = Number.isInteger(val) && val >= 1 && val <= 10 ? [val] : [];
    clearMessage();
    renderTablesGrid();
  });

  inputDate.addEventListener('change', () => {
    clearMessage();
    fetchAvailability();
  });

  inputStartTime.addEventListener('change', () => {
    clearMessage();
    if (inputStartTime.value && (!inputEndTime.value || inputEndTime.value <= inputStartTime.value)) {
      inputEndTime.value = addMinutesToTime(inputStartTime.value, 90);
    }
    fetchAvailability();
  });

  inputEndTime.addEventListener('change', () => {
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
      const response = await fetch('book_table.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          customer_name: inputName.value.trim(),
          phone: inputPhone.value.trim(),
          email: inputEmail.value.trim(),
          booking_date: inputDate.value,
          start_time: inputStartTime.value,
          end_time: inputEndTime.value,
          booking_type: getBookingType(),
          guests_count: getGuestsCount(),
          table_ids: selectedTableIds,
          last_customer_remarks: inputRemarks ? inputRemarks.value.trim() : '',
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        showMessage(data.message || 'Unable to confirm your reservation.', 'error');
        await fetchAvailability();
        return;
      }

      selectedTableIds = [];
      renderConfirmation(data.reservation);
      await fetchAvailability();
    } catch {
      showMessage('Network error while submitting your reservation. Please check XAMPP Apache.', 'error');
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
    inputStartTime.value = defaults.startTime;
    inputEndTime.value = defaults.endTime;
    selectedTableIds = [];
    clearMessage();
    updateBookingTypeUI();
    fetchAvailability();
  });

  // Initialize defaults on page load
  const defaults = getDefaultDateTime();
  inputDate.min = getTodayLocalISO();
  inputDate.value = defaults.date;
  inputStartTime.value = defaults.startTime;
  inputEndTime.value = defaults.endTime;
  updateBookingTypeUI();
  fetchAvailability();

  // Poll availability every 10 seconds without page refresh
  setInterval(fetchAvailability, 10000);
})();
