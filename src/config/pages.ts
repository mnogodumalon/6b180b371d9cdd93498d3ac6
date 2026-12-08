/**
 * pages — the plan's DESIGNED public pages as data: ONE spec per page (`orchestrator/pagespec.py`), generated
 * from plan + structure. Its parts are in the plural (sources with their role, creates, selections,
 * counters, previews, extras); `src/config/entries.ts` and `src/config/lists.ts` are VIEWS of it.
 */
import type { PageSpec } from '@/lib/journey/pageSpec';

/** slug → the page's spec. Empty when the plan has no designed page shape. */
export const PAGES: Record<string, PageSpec> = {
  "probestunde-buchen": {
    "slug": "probestunde-buchen",
    "shape": "entry",
    "frame": {
      "link": null
    },
    "sources": [
      {
        "role": "subject",
        "entity": "lehrkraefte",
        "parentRef": null,
        "mode": "all",
        "conditions": [
          {
            "field": "aktiv",
            "value": true
          }
        ],
        "maxRecords": null,
        "title": "nachname",
        "body": [
          "vorname"
        ],
        "scopedByDoor": false
      },
      {
        "role": "entries",
        "entity": "probestunden_buchen",
        "columns": [
          "termin",
          "instrument"
        ],
        "by": "shown",
        "ref": "lehrkraft"
      },
      {
        "role": "display",
        "entity": "probestundenzeiten",
        "columns": [
          "lehrkraft",
          "wochentag",
          "startzeit"
        ],
        "title": "startzeit",
        "sort": null,
        "refs": {
          "lehrkraft": {
            "entity": "lehrkraefte",
            "title": "nachname"
          }
        }
      },
      {
        "role": "display",
        "entity": "schulferien_und_feiertage",
        "columns": [
          "bezeichnung",
          "startdatum",
          "enddatum"
        ],
        "title": "bezeichnung",
        "sort": "startdatum"
      }
    ],
    "creates": [
      {
        "role": "main",
        "entity": "probestunden_buchen",
        "fields": [
          {
            "key": "instrument",
            "required": true
          },
          {
            "key": "termin",
            "required": true
          },
          {
            "key": "schueler_vorname",
            "required": true
          },
          {
            "key": "schueler_nachname",
            "required": true
          },
          {
            "key": "geburtsdatum",
            "required": true
          },
          {
            "key": "vorkenntnisse",
            "required": true
          },
          {
            "key": "bisher_gespielt",
            "required": false,
            "when": {
              "field": "vorkenntnisse",
              "values": [
                "fortgeschritten"
              ],
              "op": "in"
            }
          },
          {
            "key": "email",
            "required": true
          },
          {
            "key": "telefon",
            "required": true
          },
          {
            "key": "eb_vorname",
            "required": false
          },
          {
            "key": "eb_nachname",
            "required": false
          },
          {
            "key": "einverstaendnis",
            "required": false
          }
        ],
        "systemFields": [],
        "deviceFields": [],
        "keyField": null,
        "linkRef": null,
        "shownRef": "lehrkraft",
        "customBlocks": [
          {
            "id": "terminwahl",
            "kind": "input",
            "binds": "probestunden_buchen.termin",
            "fields": [],
            "uses": [
              "probestundenzeiten",
              "schulferien_und_feiertage",
              "probestunden_buchen"
            ],
            "place": "before"
          }
        ]
      }
    ],
    "selections": [
      {
        "kind": "one",
        "field": "lehrkraft",
        "source": "lehrkraefte"
      }
    ],
    "counters": [],
    "previews": [],
    "extras": [],
    "reads": {
      "lehrkraefte": [
        "aktiv"
      ],
      "probestunden_buchen": [
        "lehrkraft"
      ]
    },
    "choices": []
  }
};
