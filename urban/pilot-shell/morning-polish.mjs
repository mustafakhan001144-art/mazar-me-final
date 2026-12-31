// Morning polish — Mayor read-only on screen, not only in logic. Flag-off.
// UI gating mirrors server RBAC; server remains authoritative.
import {can} from './pilot.mjs';
export function viewPermissions(role){
  const task=can(role,'complaints:task');
  const focalWrite=can(role,'focal:write');
  return {
    showTaskActions: task,
    focalFieldsDisabled: !focalWrite,
    readonlyNote: task ? '' : 'Mayor view — read / decision only'
  };
}
