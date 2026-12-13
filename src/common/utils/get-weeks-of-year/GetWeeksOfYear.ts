const GetWeekNumber = (date: Date) => {
  const dt = new Date(date);
  dt.setUTCDate(dt.getUTCDate() + 4 - (dt.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  return Math.ceil((((dt.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
};


/*
 * Weeks of the year, Sunday 00:00 -> Saturday 23:59:59.999.
 *
 * The `mondayISO` / `mondayDate` keys are legacy names kept for call sites; the
 * value they carry is the week start, which is now a Sunday.
 */
const GetWeeksOfYear = (year: number): Array<{
  mondayISO: string; sundayISO: string; mondayDate: Date; sundayDate: Date; weekNumber: number
}> => {


  const dates = [];
  const firstDayOfYear = new Date(Date.UTC(year, 0, 1));
  const firstSunday = new Date(firstDayOfYear);


  // Walk back to the Sunday that opens the first Sun-Sat week of the year.
  firstSunday.setUTCDate(firstSunday.getUTCDate() - firstSunday.getUTCDay());

  // Iterate through the year to get each Sunday and Saturday
  for (let date = new Date(firstSunday); date.getUTCFullYear() <= year; date.setUTCDate(date.getUTCDate() + 7)) {

    const mondayStart = new Date(date);
    mondayStart.setUTCHours(0, 0, 0, 0); // Start of the day (Sunday)

    const sundayEnd = new Date(date);
    sundayEnd.setUTCDate(sundayEnd.getUTCDate() + 6);
    sundayEnd.setUTCHours(23, 59, 59, 999); // End of the day (Saturday)

    // Check if Saturday is still within the current year
    if (sundayEnd.getUTCFullYear() !== year) {
      break;
    }

    dates.push({
      mondayISO: mondayStart.toISOString(),
      sundayISO: sundayEnd.toISOString(),

      mondayDate: mondayStart,
      sundayDate: sundayEnd,

      weekNumber: GetWeekNumber(mondayStart)
    });
  }

  return dates;


};

export default GetWeeksOfYear;
