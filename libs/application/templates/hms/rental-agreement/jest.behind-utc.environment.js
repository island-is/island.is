// Runs a spec west of UTC, where a UTC midnight is still the previous day
// locally, as in an applicant's browser in the Americas. Iceland and CI are
// UTC+0 all year, which hides that shift.
//
// A spec can't set TZ itself: its process.env is a copy. The environment
// runs in the worker's own process, so set TZ here and put it back after,
// before the worker moves on to another spec.
const { TestEnvironment } = require('jest-environment-node')

class BehindUtcEnvironment extends TestEnvironment {
  async setup() {
    this.originalTZ = process.env.TZ
    process.env.TZ = 'America/New_York'
    await super.setup()
  }

  async teardown() {
    if (this.originalTZ === undefined) {
      delete process.env.TZ
    } else {
      process.env.TZ = this.originalTZ
    }
    await super.teardown()
  }
}

module.exports = BehindUtcEnvironment
