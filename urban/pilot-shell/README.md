# Pilot shell (flag-off)

Additive logic only. `PILOT_SHELL` defaults off; nothing is wired into the
live app by this change, and merging deploys nothing.

- Canonical link: deployment B (release target), updated in place forever;
  no new deployment or link is created here.
- Complaints manager: owner, realtime dashboard in production wiring;
  complaint to task exactly once; postpone requires until + reason.
- Nahia 4, 6, 11 focal details writable in the webapp (name, role, phone,
  WhatsApp, email) so the loop can close; closure still needs evidence and
  owner confirmation.
- Pilot RBAC placeholders only: owner, staff1, staff2, mayor. No emails are
  invented or committed; owner confirms the four roster emails before
  production. Mayor is read/decision only.
- Production wiring (separate approval): server ops resolve role from the
  roster per request, ignore client role fields, idempotent op ids, audit
  append, one database, flag owner-only first.

## Future paradigm (design, synthetic)
Zero-chrome generative canvas; intent synthesis from Dari/English directive;
anomaly and decision simulation; ambient conversational control; 3D extruded
terrain with time scrubber. MapLibre is the concept target, simulated on
canvas in this PR with no CDN or network. Production needs licensed imagery,
server RBAC, and owner approval; flag remains off.
