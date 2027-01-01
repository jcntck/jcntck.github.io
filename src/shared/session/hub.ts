import { SchedulingService } from '../../modules/time-tracker/application/scheduling'
import { civilTime } from '../../modules/time-tracker/adapters/civil-time'
import { quickActionRules } from '../../modules/time-tracker/domain/quick-actions'
import { QuickActionsService } from '../../modules/time-tracker/application/quick-actions'
import { TrackingService } from '../../modules/time-tracker/application/tracking'
import { DocumentCodec } from '../../modules/time-tracker/adapters/codec'
import { ActivityService } from '../../modules/time-tracker/application/activities'
import { TimeTrackerController } from '../../modules/time-tracker/application/controller'
import { IndexedDbRepository } from '../../modules/time-tracker/adapters/indexeddb'
import { TimeTrackerDriveStore, DriveRequestMetrics } from '../../modules/time-tracker/adapters/drive'
import { browserRuntime } from '../../modules/time-tracker/adapters/runtime'
import { createFirebaseAuth } from '../../integrations/firebase/auth'
import { CloudSession } from '../../integrations/google-drive/session'
import { AuthSession, type AuthPort } from './auth-session'
export class Hub {
  private driveBusy = false
  acquireDrive() { if (this.driveBusy) return false; this.driveBusy = true; return true }
  releaseDrive() { this.driveBusy = false }
  readonly auth: AuthSession
  get drive() { return this.cloud.authorization }
  readonly timeTrackerMetrics = new DriveRequestMetrics()
  readonly tracking: TrackingService
  readonly quickActions: QuickActionsService
  readonly schedules: SchedulingService
  readonly civilTime = civilTime
  readonly activities: ActivityService
  readonly timeTracker: TimeTrackerController
  readonly cloud: CloudSession
  constructor(port: AuthPort, cloud?: CloudSession) {
    this.cloud = cloud ?? new CloudSession(undefined, () => this.auth.isValid() ? this.auth.getSnapshot().identity?.googleId : undefined)
    this.auth = new AuthSession(port, () => { this.cloud.clearLocalSession(); this.timeTracker?.clear(); this.timeTrackerMetrics.clear() })
    const identity = () => this.auth.isValid() ? this.auth.getSnapshot().identity?.googleId : undefined
    const rules = quickActionRules(civilTime)
    this.timeTracker = new TimeTrackerController(new IndexedDbRepository(undefined, undefined, rules.validators), this.cloud.authorization, owner => new TimeTrackerDriveStore(this.cloud.authorization.request(owner), new DocumentCodec(rules.validators), this.timeTrackerMetrics.record), browserRuntime, identity, rules)
    this.schedules = new SchedulingService(this.timeTracker, civilTime, browserRuntime.id, browserRuntime.now)
    this.tracking = new TrackingService(this.timeTracker, civilTime, browserRuntime.id, browserRuntime.now)
    this.activities = new ActivityService(this.timeTracker, browserRuntime.id, browserRuntime.now)
    this.quickActions = new QuickActionsService(this.timeTracker, this.tracking, this.activities, browserRuntime.id, browserRuntime.now)
    this.auth.subscribe(() => { if (this.auth.isValid()) this.cloud.restoreCache() })
  }
}
let defaultHub: Hub | undefined
export const getDefaultHub = () => defaultHub ??= new Hub(createFirebaseAuth())
