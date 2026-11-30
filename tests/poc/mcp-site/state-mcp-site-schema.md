# State via interactions: stored schema of the MCP-built site

Source: `/opt/cursor/artifacts/state-mcp-site-schema.json` holds the full `_elementor_data` of both pages as stored after save (Lumen Landing post 10, Build your kit post 14). The `_elementor_data` meta value is a JSON string; the export parses it once, nothing else is changed. Authored with `elementor/build-composition` (`interactions` map, `style` strings), then `elementor/publish-document`.

## (a) Shape of `interactions`

```json
{ "interactions": { "version": 1, "items": [ <interaction-item>, ... ] } }
```

An element carries at most 5 items (validated on save). Each item is `{ "$$type": "interaction-item", "value": {...} }`:

| field | type | notes |
|---|---|---|
| `interaction_id` | string prop | assigned on save (`<postId>-<elementId>-<hash>`) |
| `trigger` | string prop | `load`, `scrollIn`, `scrollOut`, `scrollOn`, `hover`, `click`. State items use `load` (setup/derive) or `click` |
| `animation` | `animation-preset-props` | animation items only; absent on state items |
| `state_action` | `state-action` | state items only; replaces `animation` |
| `breakpoints` | `interaction-breakpoints` | optional, excluded breakpoints |

`state_action` = `{ "$$type": "state-action", "value": { ... } }` with string props:

| field | type | meaning |
|---|---|---|
| `action` | enum string | `declare`, `set`, `toggle`, `step`, `bind`, `pick`, `compute`, `compare`, `reset`, `show_if`, `fill` |
| `key` | string `^[a-z][a-z0-9_-]{0,31}$` | name in the scope (use `[a-zA-Z0-9_]` for keys used in expressions). `reset` uses `all` |
| `value` | string | required except for `toggle`, `bind`, `reset`. `declare`: default; `set`: literal; `step`: delta; `pick`: this element's price; `compute`: arithmetic over keys (`+ - *`, a map value is summed); `compare`: `a>b`, `>=`, `<`, `<=`; `show_if`: comma list (or `@parent`); `fill`: comma ids or `*` |
| `min`, `max` | numeric string, optional | `step` clamp; at a bound the element gets `e--disabled` |
| `state` | class state, optional | one of the class states (`e--selected`, `e--disabled`, `e--expanded`, ...). `set`: class while key equals value; `pick`: class while picked (default `e--selected`); `compare`: class while true |

Scope: nearest ancestor-or-self element with a `declare` item (marked `data-e-state-scope` at runtime); an element with no such ancestor is its own scope. Runtime state is per page load and per scope.

## (b) Patterns

### Pricing toggle (monthly/yearly) (Lumen Landing)

Scope root `pricing` declares `yearly=0`. The two billing buttons `set` it to 0/1 and mirror the active choice with the `e--selected` class (`state` param). Each price heading owns two items: `compute p_<plan> = base-delta*yearly` and `bind p_<plan>`. The Pro card runs `compare hl_pro = yearly>0` and gets `e--selected` (the highlight); the note uses `show_if yearly=1`.

Items at a glance:

- `pricing`: load -> action=declare, key=yearly, value=0
- `bill-yearly`: click -> action=set, key=yearly, value=1, state=e--selected
- `pro-card`: load -> action=compare, key=hl_pro, value=yearly>0, state=e--selected
- `pro-price`: load -> action=compute, key=p_pro, value=30-6*yearly; load -> action=bind, key=p_pro
- `yearly-note`: load -> action=show_if, key=yearly, value=1

Stored JSON (trimmed to the relevant elements; `interactions` is verbatim):

```json
[
  {
    "id": "29e2abdc",
    "title": "pricing",
    "type": "e-div-block",
    "interactions": {
      "items": [
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "load"
            },
            "state_action": {
              "$$type": "state-action",
              "value": {
                "action": {
                  "$$type": "string",
                  "value": "declare"
                },
                "key": {
                  "$$type": "string",
                  "value": "yearly"
                },
                "value": {
                  "$$type": "string",
                  "value": "0"
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "10-29e2abdc-ce6fc2f"
            }
          }
        }
      ],
      "version": 1
    }
  },
  {
    "id": "2c1d13fc",
    "title": "bill-yearly",
    "type": "e-button",
    "settings": {
      "text": {
        "$$type": "escaped-html",
        "value": "Yearly (save 20%)"
      }
    },
    "interactions": {
      "items": [
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "click"
            },
            "state_action": {
              "$$type": "state-action",
              "value": {
                "action": {
                  "$$type": "string",
                  "value": "set"
                },
                "key": {
                  "$$type": "string",
                  "value": "yearly"
                },
                "value": {
                  "$$type": "string",
                  "value": "1"
                },
                "state": {
                  "$$type": "string",
                  "value": "e--selected"
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "10-2c1d13fc-111de2d"
            }
          }
        }
      ],
      "version": 1
    },
    "style_state_variants": [
      "e--disabled",
      "e--selected",
      "hover"
    ]
  },
  {
    "id": "2684ea47",
    "title": "pro-card",
    "type": "e-div-block",
    "interactions": {
      "items": [
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "load"
            },
            "state_action": {
              "$$type": "state-action",
              "value": {
                "action": {
                  "$$type": "string",
                  "value": "compare"
                },
                "key": {
                  "$$type": "string",
                  "value": "hl_pro"
                },
                "value": {
                  "$$type": "string",
                  "value": "yearly>0"
                },
                "state": {
                  "$$type": "string",
                  "value": "e--selected"
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "10-2684ea47-f7a9bed"
            }
          }
        }
      ],
      "version": 1
    },
    "style_state_variants": [
      "e--selected"
    ]
  },
  {
    "id": "270b02c2",
    "title": "pro-price",
    "type": "e-heading",
    "settings": {
      "title": {
        "$$type": "escaped-html",
        "value": "30"
      }
    },
    "interactions": {
      "items": [
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "load"
            },
            "state_action": {
              "$$type": "state-action",
              "value": {
                "action": {
                  "$$type": "string",
                  "value": "compute"
                },
                "key": {
                  "$$type": "string",
                  "value": "p_pro"
                },
                "value": {
                  "$$type": "string",
                  "value": "30-6*yearly"
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "10-270b02c2-b6c8181"
            }
          }
        },
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "load"
            },
            "state_action": {
              "$$type": "state-action",
              "value": {
                "action": {
                  "$$type": "string",
                  "value": "bind"
                },
                "key": {
                  "$$type": "string",
                  "value": "p_pro"
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "10-270b02c2-09bdcdb"
            }
          }
        }
      ],
      "version": 1
    }
  },
  {
    "id": "71e0ed2",
    "title": "yearly-note",
    "type": "e-paragraph",
    "settings": {
      "paragraph": {
        "$$type": "escaped-html",
        "value": "Billed annually. You get 2 months free."
      }
    },
    "interactions": {
      "items": [
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "load"
            },
            "state_action": {
              "$$type": "state-action",
              "value": {
                "action": {
                  "$$type": "string",
                  "value": "show_if"
                },
                "key": {
                  "$$type": "string",
                  "value": "yearly"
                },
                "value": {
                  "$$type": "string",
                  "value": "1"
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "10-71e0ed2-4fdc3c3"
            }
          }
        }
      ],
      "version": 1
    }
  }
]
```

### Filter gallery (Lumen Landing)

Scope root `gallery` declares `filter=all`. Filter buttons `set filter=<cat>` and reflect `e--selected`. Each card carries its own category as a `show_if filter=all,<cat>` item; hidden cards get `display:none`. No parent schema lists the cards.

Items at a glance:

- `gallery`: load -> action=declare, key=filter, value=all
- `f-design`: click -> action=set, key=filter, value=design, state=e--selected
- `g1`: load -> action=show_if, key=filter, value=all,design; scrollIn -> animation scale 

Stored JSON (trimmed to the relevant elements; `interactions` is verbatim):

```json
[
  {
    "id": "722aed42",
    "title": "gallery",
    "type": "e-div-block",
    "interactions": {
      "items": [
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "load"
            },
            "state_action": {
              "$$type": "state-action",
              "value": {
                "action": {
                  "$$type": "string",
                  "value": "declare"
                },
                "key": {
                  "$$type": "string",
                  "value": "filter"
                },
                "value": {
                  "$$type": "string",
                  "value": "all"
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "10-722aed42-588ebc3"
            }
          }
        }
      ],
      "version": 1
    }
  },
  {
    "id": "945f161",
    "title": "f-design",
    "type": "e-button",
    "settings": {
      "text": {
        "$$type": "escaped-html",
        "value": "Design"
      }
    },
    "interactions": {
      "items": [
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "click"
            },
            "state_action": {
              "$$type": "state-action",
              "value": {
                "action": {
                  "$$type": "string",
                  "value": "set"
                },
                "key": {
                  "$$type": "string",
                  "value": "filter"
                },
                "value": {
                  "$$type": "string",
                  "value": "design"
                },
                "state": {
                  "$$type": "string",
                  "value": "e--selected"
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "10-945f161-da1160c"
            }
          }
        }
      ],
      "version": 1
    },
    "style_state_variants": [
      "e--disabled",
      "e--selected",
      "hover"
    ]
  },
  {
    "id": "171f5293",
    "title": "g1",
    "type": "e-div-block",
    "interactions": {
      "items": [
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "load"
            },
            "state_action": {
              "$$type": "state-action",
              "value": {
                "action": {
                  "$$type": "string",
                  "value": "show_if"
                },
                "key": {
                  "$$type": "string",
                  "value": "filter"
                },
                "value": {
                  "$$type": "string",
                  "value": "all,design"
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "10-171f5293-74069ab"
            }
          }
        },
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "scrollIn"
            },
            "animation": {
              "$$type": "animation-preset-props",
              "value": {
                "effect": {
                  "$$type": "string",
                  "value": "scale"
                },
                "type": {
                  "$$type": "string",
                  "value": "in"
                },
                "direction": {
                  "$$type": "string",
                  "value": ""
                },
                "timing_config": {
                  "$$type": "timing-config",
                  "value": {
                    "duration": {
                      "$$type": "size",
                      "value": {
                        "size": 500,
                        "unit": "ms"
                      }
                    },
                    "delay": {
                      "$$type": "size",
                      "value": {
                        "size": 0,
                        "unit": "ms"
                      }
                    }
                  }
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "10-171f5293-0230d11"
            }
          }
        }
      ],
      "version": 1
    },
    "style_state_variants": [
      "e--selected"
    ]
  }
]
```

### FAQ accordion with expand/collapse all (Lumen Landing)

Scope root `faq` declares a dummy key. Each item `pick`s itself into the map `open` (value is irrelevant) and reflects `e--expanded`. The answer paragraph uses `show_if open=@parent` (visible when its parent item is in the map). `fill open=*` writes every known picker into the map; `reset` empties it.

Items at a glance:

- `faq`: load -> action=declare, key=faqscope, value=x
- `q1`: click -> action=pick, key=open, value=1, state=e--expanded
- `q1-a`: load -> action=show_if, key=open, value=@parent
- `expand-all`: click -> action=fill, key=open, value=*
- `collapse-all`: click -> action=reset, key=all

Stored JSON (trimmed to the relevant elements; `interactions` is verbatim):

```json
[
  {
    "id": "269900cb",
    "title": "faq",
    "type": "e-div-block",
    "interactions": {
      "items": [
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "load"
            },
            "state_action": {
              "$$type": "state-action",
              "value": {
                "action": {
                  "$$type": "string",
                  "value": "declare"
                },
                "key": {
                  "$$type": "string",
                  "value": "faqscope"
                },
                "value": {
                  "$$type": "string",
                  "value": "x"
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "10-269900cb-df9c782"
            }
          }
        }
      ],
      "version": 1
    }
  },
  {
    "id": "14ed72df",
    "title": "q1",
    "type": "e-div-block",
    "interactions": {
      "items": [
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "click"
            },
            "state_action": {
              "$$type": "state-action",
              "value": {
                "action": {
                  "$$type": "string",
                  "value": "pick"
                },
                "key": {
                  "$$type": "string",
                  "value": "open"
                },
                "value": {
                  "$$type": "string",
                  "value": "1"
                },
                "state": {
                  "$$type": "string",
                  "value": "e--expanded"
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "10-14ed72df-2d156b2"
            }
          }
        }
      ],
      "version": 1
    },
    "style_state_variants": [
      "e--expanded",
      "e--selected"
    ]
  },
  {
    "id": "4b183300",
    "title": "q1-a",
    "type": "e-paragraph",
    "settings": {
      "paragraph": {
        "$$type": "escaped-html",
        "value": "Yes, upgrade or downgrade any time."
      }
    },
    "interactions": {
      "items": [
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "load"
            },
            "state_action": {
              "$$type": "state-action",
              "value": {
                "action": {
                  "$$type": "string",
                  "value": "show_if"
                },
                "key": {
                  "$$type": "string",
                  "value": "open"
                },
                "value": {
                  "$$type": "string",
                  "value": "@parent"
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "10-4b183300-e1746d2"
            }
          }
        }
      ],
      "version": 1
    }
  },
  {
    "id": "7b34533c",
    "title": "expand-all",
    "type": "e-button",
    "settings": {
      "text": {
        "$$type": "escaped-html",
        "value": "Expand all"
      }
    },
    "interactions": {
      "items": [
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "click"
            },
            "state_action": {
              "$$type": "state-action",
              "value": {
                "action": {
                  "$$type": "string",
                  "value": "fill"
                },
                "key": {
                  "$$type": "string",
                  "value": "open"
                },
                "value": {
                  "$$type": "string",
                  "value": "*"
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "10-7b34533c-c85eb57"
            }
          }
        }
      ],
      "version": 1
    },
    "style_state_variants": [
      "e--disabled",
      "e--selected",
      "hover"
    ]
  },
  {
    "id": "4c829910",
    "title": "collapse-all",
    "type": "e-button",
    "settings": {
      "text": {
        "$$type": "escaped-html",
        "value": "Collapse all"
      }
    },
    "interactions": {
      "items": [
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "click"
            },
            "state_action": {
              "$$type": "state-action",
              "value": {
                "action": {
                  "$$type": "string",
                  "value": "reset"
                },
                "key": {
                  "$$type": "string",
                  "value": "all"
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "10-4c829910-4bd85ad"
            }
          }
        }
      ],
      "version": 1
    },
    "style_state_variants": [
      "e--disabled",
      "e--selected",
      "hover"
    ]
  }
]
```

### Wizard with progress indicator (Build your kit)

Scope root `wizard` declares `step=1` and `role`. Back/Next are `step` items with `min=1,max=3` and automatically get `e--disabled` at the bounds. Panels use `show_if step=<n>`. Each progress dot runs `compare dkN = step>=N` and gets `e--selected`. `bind step` prints the number; role buttons `set role=<name>`, and the confirm heading `bind`s it.

Items at a glance:

- `wizard`: load -> action=declare, key=step, value=1; load -> action=declare, key=role, value=Not chosen
- `wiz-next`: click -> action=step, key=step, value=1, min=1, max=3
- `dot2`: load -> action=compare, key=dk2, value=step>=2, state=e--selected
- `panel-2`: load -> action=show_if, key=step, value=2
- `role-developer`: click -> action=set, key=role, value=Developer, state=e--selected
- `confirm-role`: load -> action=bind, key=role

Stored JSON (trimmed to the relevant elements; `interactions` is verbatim):

```json
[
  {
    "id": "6875a3d8",
    "title": "wizard",
    "type": "e-div-block",
    "interactions": {
      "items": [
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "load"
            },
            "state_action": {
              "$$type": "state-action",
              "value": {
                "action": {
                  "$$type": "string",
                  "value": "declare"
                },
                "key": {
                  "$$type": "string",
                  "value": "step"
                },
                "value": {
                  "$$type": "string",
                  "value": "1"
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "14-6875a3d8-8343ae9"
            }
          }
        },
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "load"
            },
            "state_action": {
              "$$type": "state-action",
              "value": {
                "action": {
                  "$$type": "string",
                  "value": "declare"
                },
                "key": {
                  "$$type": "string",
                  "value": "role"
                },
                "value": {
                  "$$type": "string",
                  "value": "Not chosen"
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "14-6875a3d8-76c71a9"
            }
          }
        }
      ],
      "version": 1
    }
  },
  {
    "id": "5fa252cf",
    "title": "wiz-next",
    "type": "e-button",
    "settings": {
      "text": {
        "$$type": "escaped-html",
        "value": "Next"
      }
    },
    "interactions": {
      "items": [
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "click"
            },
            "state_action": {
              "$$type": "state-action",
              "value": {
                "action": {
                  "$$type": "string",
                  "value": "step"
                },
                "key": {
                  "$$type": "string",
                  "value": "step"
                },
                "value": {
                  "$$type": "string",
                  "value": "1"
                },
                "min": {
                  "$$type": "string",
                  "value": "1"
                },
                "max": {
                  "$$type": "string",
                  "value": "3"
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "14-5fa252cf-f93ae7f"
            }
          }
        }
      ],
      "version": 1
    },
    "style_state_variants": [
      "e--disabled",
      "e--selected",
      "hover"
    ]
  },
  {
    "id": "58ac89d0",
    "title": "dot2",
    "type": "e-heading",
    "settings": {
      "title": {
        "$$type": "escaped-html",
        "value": "2"
      }
    },
    "interactions": {
      "items": [
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "load"
            },
            "state_action": {
              "$$type": "state-action",
              "value": {
                "action": {
                  "$$type": "string",
                  "value": "compare"
                },
                "key": {
                  "$$type": "string",
                  "value": "dk2"
                },
                "value": {
                  "$$type": "string",
                  "value": "step>=2"
                },
                "state": {
                  "$$type": "string",
                  "value": "e--selected"
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "14-58ac89d0-90bc85f"
            }
          }
        }
      ],
      "version": 1
    },
    "style_state_variants": [
      "e--selected"
    ]
  },
  {
    "id": "2fa9edf3",
    "title": "panel-2",
    "type": "e-div-block",
    "interactions": {
      "items": [
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "load"
            },
            "state_action": {
              "$$type": "state-action",
              "value": {
                "action": {
                  "$$type": "string",
                  "value": "show_if"
                },
                "key": {
                  "$$type": "string",
                  "value": "step"
                },
                "value": {
                  "$$type": "string",
                  "value": "2"
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "14-2fa9edf3-ee117e6"
            }
          }
        }
      ],
      "version": 1
    }
  },
  {
    "id": "4791f2cd",
    "title": "role-developer",
    "type": "e-button",
    "settings": {
      "text": {
        "$$type": "escaped-html",
        "value": "Developer"
      }
    },
    "interactions": {
      "items": [
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "click"
            },
            "state_action": {
              "$$type": "state-action",
              "value": {
                "action": {
                  "$$type": "string",
                  "value": "set"
                },
                "key": {
                  "$$type": "string",
                  "value": "role"
                },
                "value": {
                  "$$type": "string",
                  "value": "Developer"
                },
                "state": {
                  "$$type": "string",
                  "value": "e--selected"
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "14-4791f2cd-9a6644c"
            }
          }
        }
      ],
      "version": 1
    },
    "style_state_variants": [
      "e--disabled",
      "e--selected",
      "hover"
    ]
  },
  {
    "id": "481478e3",
    "title": "confirm-role",
    "type": "e-heading",
    "settings": {
      "title": {
        "$$type": "escaped-html",
        "value": "Not chosen"
      }
    },
    "interactions": {
      "items": [
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "load"
            },
            "state_action": {
              "$$type": "state-action",
              "value": {
                "action": {
                  "$$type": "string",
                  "value": "bind"
                },
                "key": {
                  "$$type": "string",
                  "value": "role"
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "14-481478e3-9ae92a8"
            }
          }
        }
      ],
      "version": 1
    }
  }
]
```

### Configurator / cart with free-threshold and over-budget (Build your kit)

Scope root `cart` declares `qty=1`, `budget=150` and runs `compute total = picked*qty` (a map value is summed). Add-on cards `pick` their own price (value) and get `e--selected`. `free-setup` runs `compare free = total>=60` -> `e--selected`; `summary` runs `compare over = total>budget` -> `e--expanded` (red via style variant). `bind total` pulses through the motion engine. `reset` restores qty, budget and empties the picks.

Items at a glance:

- `cart`: load -> action=declare, key=qty, value=1; load -> action=declare, key=budget, value=150; load -> action=compute, key=total, value=picked*qty
- `a1`: click -> action=pick, key=picked, value=20
- `seat-inc`: click -> action=step, key=qty, value=1, min=1, max=10
- `free-setup`: load -> action=compare, key=free, value=total>=60, state=e--selected
- `summary`: load -> action=compare, key=over, value=total>budget, state=e--expanded
- `sum-total`: load -> action=bind, key=total
- `cart-reset`: click -> action=reset, key=all

Stored JSON (trimmed to the relevant elements; `interactions` is verbatim):

```json
[
  {
    "id": "744564d1",
    "title": "cart",
    "type": "e-div-block",
    "interactions": {
      "items": [
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "load"
            },
            "state_action": {
              "$$type": "state-action",
              "value": {
                "action": {
                  "$$type": "string",
                  "value": "declare"
                },
                "key": {
                  "$$type": "string",
                  "value": "qty"
                },
                "value": {
                  "$$type": "string",
                  "value": "1"
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "14-744564d1-65d29de"
            }
          }
        },
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "load"
            },
            "state_action": {
              "$$type": "state-action",
              "value": {
                "action": {
                  "$$type": "string",
                  "value": "declare"
                },
                "key": {
                  "$$type": "string",
                  "value": "budget"
                },
                "value": {
                  "$$type": "string",
                  "value": "150"
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "14-744564d1-4fb6495"
            }
          }
        },
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "load"
            },
            "state_action": {
              "$$type": "state-action",
              "value": {
                "action": {
                  "$$type": "string",
                  "value": "compute"
                },
                "key": {
                  "$$type": "string",
                  "value": "total"
                },
                "value": {
                  "$$type": "string",
                  "value": "picked*qty"
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "14-744564d1-5965aca"
            }
          }
        }
      ],
      "version": 1
    }
  },
  {
    "id": "2a8d320",
    "title": "a1",
    "type": "e-div-block",
    "interactions": {
      "items": [
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "click"
            },
            "state_action": {
              "$$type": "state-action",
              "value": {
                "action": {
                  "$$type": "string",
                  "value": "pick"
                },
                "key": {
                  "$$type": "string",
                  "value": "picked"
                },
                "value": {
                  "$$type": "string",
                  "value": "20"
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "14-2a8d320-5313e57"
            }
          }
        }
      ],
      "version": 1
    },
    "style_state_variants": [
      "e--selected"
    ]
  },
  {
    "id": "31b51d7a",
    "title": "seat-inc",
    "type": "e-button",
    "settings": {
      "text": {
        "$$type": "escaped-html",
        "value": "+"
      }
    },
    "interactions": {
      "items": [
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "click"
            },
            "state_action": {
              "$$type": "state-action",
              "value": {
                "action": {
                  "$$type": "string",
                  "value": "step"
                },
                "key": {
                  "$$type": "string",
                  "value": "qty"
                },
                "value": {
                  "$$type": "string",
                  "value": "1"
                },
                "min": {
                  "$$type": "string",
                  "value": "1"
                },
                "max": {
                  "$$type": "string",
                  "value": "10"
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "14-31b51d7a-072bbaf"
            }
          }
        }
      ],
      "version": 1
    },
    "style_state_variants": [
      "e--disabled",
      "e--selected",
      "hover"
    ]
  },
  {
    "id": "66413610",
    "title": "free-setup",
    "type": "e-div-block",
    "interactions": {
      "items": [
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "load"
            },
            "state_action": {
              "$$type": "state-action",
              "value": {
                "action": {
                  "$$type": "string",
                  "value": "compare"
                },
                "key": {
                  "$$type": "string",
                  "value": "free"
                },
                "value": {
                  "$$type": "string",
                  "value": "total>=60"
                },
                "state": {
                  "$$type": "string",
                  "value": "e--selected"
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "14-66413610-2220d1e"
            }
          }
        }
      ],
      "version": 1
    },
    "style_state_variants": [
      "e--selected"
    ]
  },
  {
    "id": "796e14bb",
    "title": "summary",
    "type": "e-div-block",
    "interactions": {
      "items": [
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "load"
            },
            "state_action": {
              "$$type": "state-action",
              "value": {
                "action": {
                  "$$type": "string",
                  "value": "compare"
                },
                "key": {
                  "$$type": "string",
                  "value": "over"
                },
                "value": {
                  "$$type": "string",
                  "value": "total>budget"
                },
                "state": {
                  "$$type": "string",
                  "value": "e--expanded"
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "14-796e14bb-691c82c"
            }
          }
        }
      ],
      "version": 1
    },
    "style_state_variants": [
      "e--expanded"
    ]
  },
  {
    "id": "3086b433",
    "title": "sum-total",
    "type": "e-heading",
    "settings": {
      "title": {
        "$$type": "escaped-html",
        "value": "0"
      }
    },
    "interactions": {
      "items": [
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "load"
            },
            "state_action": {
              "$$type": "state-action",
              "value": {
                "action": {
                  "$$type": "string",
                  "value": "bind"
                },
                "key": {
                  "$$type": "string",
                  "value": "total"
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "14-3086b433-bf0fe8a"
            }
          }
        }
      ],
      "version": 1
    }
  },
  {
    "id": "55308771",
    "title": "cart-reset",
    "type": "e-button",
    "settings": {
      "text": {
        "$$type": "escaped-html",
        "value": "Reset"
      }
    },
    "interactions": {
      "items": [
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "click"
            },
            "state_action": {
              "$$type": "state-action",
              "value": {
                "action": {
                  "$$type": "string",
                  "value": "reset"
                },
                "key": {
                  "$$type": "string",
                  "value": "all"
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "14-55308771-d009082"
            }
          }
        }
      ],
      "version": 1
    },
    "style_state_variants": [
      "e--disabled",
      "e--selected",
      "hover"
    ]
  }
]
```

### State plus animation on the same elements (Lumen Landing)

Animation items (`load` slide, `scrollIn` fade/slide) live in the same `interactions.items` array as state items and use the same item shape; only one of `animation` / `state_action` is set per item. Every `bind` update additionally pulses the bound element via `motion-engine.js`.

Items at a glance:

- `hero-title`: load -> animation slide bottom
- `plans`: scrollIn -> animation slide bottom

Stored JSON (trimmed to the relevant elements; `interactions` is verbatim):

```json
[
  {
    "id": "218fe6dc",
    "title": "hero-title",
    "type": "e-heading",
    "settings": {
      "title": {
        "$$type": "escaped-html",
        "value": "Lumen: the workspace that ships with you"
      }
    },
    "interactions": {
      "items": [
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "load"
            },
            "animation": {
              "$$type": "animation-preset-props",
              "value": {
                "effect": {
                  "$$type": "string",
                  "value": "slide"
                },
                "type": {
                  "$$type": "string",
                  "value": "in"
                },
                "direction": {
                  "$$type": "string",
                  "value": "bottom"
                },
                "timing_config": {
                  "$$type": "timing-config",
                  "value": {
                    "duration": {
                      "$$type": "size",
                      "value": {
                        "size": 800,
                        "unit": "ms"
                      }
                    },
                    "delay": {
                      "$$type": "size",
                      "value": {
                        "size": 0,
                        "unit": "ms"
                      }
                    }
                  }
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "10-218fe6dc-2649457"
            }
          }
        }
      ],
      "version": 1
    }
  },
  {
    "id": "51f0ff2d",
    "title": "plans",
    "type": "e-div-block",
    "interactions": {
      "items": [
        {
          "$$type": "interaction-item",
          "value": {
            "trigger": {
              "$$type": "string",
              "value": "scrollIn"
            },
            "animation": {
              "$$type": "animation-preset-props",
              "value": {
                "effect": {
                  "$$type": "string",
                  "value": "slide"
                },
                "type": {
                  "$$type": "string",
                  "value": "in"
                },
                "direction": {
                  "$$type": "string",
                  "value": "bottom"
                },
                "timing_config": {
                  "$$type": "timing-config",
                  "value": {
                    "duration": {
                      "$$type": "size",
                      "value": {
                        "size": 700,
                        "unit": "ms"
                      }
                    },
                    "delay": {
                      "$$type": "size",
                      "value": {
                        "size": 0,
                        "unit": "ms"
                      }
                    }
                  }
                }
              }
            },
            "interaction_id": {
              "$$type": "string",
              "value": "10-51f0ff2d-3f7a366"
            }
          }
        }
      ],
      "version": 1
    }
  }
]
```
