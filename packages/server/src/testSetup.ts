import { setOrdinancesForTests } from "./society/society.js";

// Society Slice B: today's ordinances move fares and arrival bonuses by the calendar. Every test starts on a common day
// everywhere (no toll, no easing) so the tests that are about other things do not change with the date; a test about
// ordinances sets its own with setOrdinancesForTests.
setOrdinancesForTests({});
