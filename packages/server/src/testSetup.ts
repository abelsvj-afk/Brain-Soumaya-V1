import { neutralMarket } from "@brain/shared";
import { setOrdinancesForTests } from "./society/society.js";
import { setMarketForTests } from "./society/market.js";

// Society Slice B: today's ordinances move fares and arrival bonuses by the calendar. Every test starts on a common day
// everywhere (no toll, no easing) so the tests that are about other things do not change with the date; a test about
// ordinances sets its own with setOrdinancesForTests.
setOrdinancesForTests({});
// Society Slice D: the Station's market moves with the society. Tests that are not about it run on the G1 market exactly; a
// test about the market sets its own with setMarketForTests.
setMarketForTests(neutralMarket());
