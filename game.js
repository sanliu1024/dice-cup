function rollFive(random = () => crypto.getRandomValues(new Uint8Array(1))[0]) {
  const dice = [];
  while (dice.length < 5) {
    const byte = random();
    if (byte < 252) dice.push(1 + (byte % 6));
  }
  return dice;
}
function validRound(data) {
  return (
    Number.isSafeInteger(data?.round) &&
    data.round > 0 &&
    typeof data.open === "boolean" &&
    Array.isArray(data.dice) &&
    data.dice.length === 5 &&
    data.dice.every((n) => Number.isInteger(n) && n >= 1 && n <= 6)
  );
}
if (typeof module !== "undefined") module.exports = { rollFive, validRound };
