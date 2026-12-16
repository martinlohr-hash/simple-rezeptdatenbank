function calculateImpact({deltaCents,portions,days}) { return [deltaCents,portions,days].every(Number.isInteger) && deltaCents>=1 && deltaCents<=500 && portions>=1 && portions<=5000 && days>=1 && days<=31 ? deltaCents*portions*days : null; }
(() => {
const inputs = ['delta', 'portions', 'days'].map(key => document.getElementById('impact-' + key));
if (inputs.some(input => !input)) return;
const labels = ['Mehrkosten pro Portion', 'Portionen am Tag', 'Öffnungstage im Monat'];
const currency = value => new Intl.NumberFormat('de-DE', {style: 'currency', currency: 'EUR'}).format(value);
function updateImpact() {
  const values = inputs.map(input => input.value === '' ? NaN : Number(input.value));
  const errors = inputs.map((input, index) => {
    const invalid = !Number.isInteger(values[index]) || values[index] < Number(input.min) || values[index] > Number(input.max);
    input.setAttribute('aria-invalid', String(invalid));
    const error = invalid ? labels[index] + ': Bitte eine ganze Zahl von ' + input.min + ' bis ' + Number(input.max).toLocaleString('de-DE') + ' eingeben.' : '';
    document.getElementById(input.id + '-error').textContent = error;
    return error;
  });
  const total = calculateImpact({deltaCents: values[0], portions: values[1], days: values[2]});
  document.getElementById('impact-total').textContent = total === null ? '—' : currency(total / 100);
  document.getElementById('impact-formula').textContent = total === null ? '' : `${currency(values[0] / 100)} × ${values[1]} Portionen × ${values[2]} Tage`;
  document.getElementById('impact-error').textContent = errors.filter(Boolean).join(' ');
}
inputs.forEach(input => input.addEventListener('input', updateImpact));
updateImpact();
})();
