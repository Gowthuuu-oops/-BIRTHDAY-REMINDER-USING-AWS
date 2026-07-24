const birthdayForm = document.getElementById('birthdayForm');
const list = document.getElementById('list');
let birthdays = [];

birthdayForm.addEventListener('submit', function(e) {
  e.preventDefault();

  const name = document.getElementById('name').value.trim();
  const birthdate = document.getElementById('birthdate').value;
  const gift = document.getElementById('gift').value.trim();
  const note = document.getElementById('note').value.trim();

  if (name && birthdate) {
    const birthday = {
      id: Date.now(), // unique ID
      name,
      birthdate,
      gift,
      note
    };
    birthdays.push(birthday);
    displayBirthdays();
    birthdayForm.reset();
  } else {
    alert('Please fill in name and birthdate.');
  }
});

function displayBirthdays() {
  list.innerHTML = '';
  birthdays.forEach(b => {
    const birthDateObj = new Date(b.birthdate);
    const today = new Date();
    const isToday = (birthDateObj.getDate() === today.getDate() &&
                     birthDateObj.getMonth() === today.getMonth());

    const li = document.createElement('li');
    li.innerHTML = `
      <strong>${b.name}</strong> - ${birthDateObj.toLocaleDateString()}
      ${isToday ? '<span style="color: red;"> 🎉 Today!</span>' : ''}
      ${b.gift ? `<br>🎁 Gift: ${b.gift}` : ''}
      ${b.note ? `<br>📝 Note: ${b.note}` : ''}
    `;
    list.appendChild(li);
  });
}
