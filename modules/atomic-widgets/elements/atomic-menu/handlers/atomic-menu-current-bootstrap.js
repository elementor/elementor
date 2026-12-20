// Runs before the handler bundle loads, so it mirrors url-matcher.js and the current handler instead of importing them.
// The parity tests in atomic-menu-current-handler.test.js pin both sides together.
( function() {
	var MENU_SELECTOR = '[data-element_type="e-menu"]';
	var ITEM_SELECTOR = '[data-element_type="e-menu-item"]';
	var ENTRY_SELECTOR = '[data-element_type="e-menu-entry"]';
	var SUBMENU_SELECTOR = '[data-element_type="e-menu-submenu"]';
	var CURRENT_SOURCE_SELECTOR = ITEM_SELECTOR + '[aria-current], ' + SUBMENU_SELECTOR + ' a[aria-current]';
	var CURRENT_CHANGE_EVENT = 'elementor/menu/current-change';
	var CURRENT_CLASS = 'e--current';
	var ANCESTOR_CLASS = 'e--current-ancestor';
	var SUPPORTED_PROTOCOLS = [ 'http:', 'https:' ];
	var IGNORED_PARAM_PREFIX = 'utm_';
	var IGNORED_PARAMS = [ 'fbclid', 'gclid', 'elementor-preview', 'ver', 'preview', 'preview_id', 'preview_nonce' ];
	// An ampersand written as an escape, so content filters cannot rewrite it.
	var PARAM_SEPARATOR = '\x26';

	function parseUrl( href, base ) {
		var url;

		if ( ! href ) {
			return null;
		}

		try {
			url = new URL( href, base );
		} catch ( error ) {
			return null;
		}

		return -1 === SUPPORTED_PROTOCOLS.indexOf( url.protocol ) ? null : url;
	}

	function isIgnoredParam( key ) {
		return -1 !== IGNORED_PARAMS.indexOf( key ) || 0 === key.indexOf( IGNORED_PARAM_PREFIX );
	}

	function comparableParams( params ) {
		var pairs = [];

		params.forEach( function( value, key ) {
			if ( ! isIgnoredParam( key ) ) {
				pairs.push( key + '=' + value );
			}
		} );

		return pairs.sort().join( PARAM_SEPARATOR );
	}

	function normalizeHost( url ) {
		return url.host.toLowerCase().replace( /^www\./, '' );
	}

	function normalizePath( url ) {
		return url.pathname.replace( /^\/+|\/+$/g, '' );
	}

	function isSamePage( link, page ) {
		if ( normalizeHost( link ) !== normalizeHost( page ) ) {
			return false;
		}

		if ( normalizePath( link ) !== normalizePath( page ) ) {
			return false;
		}

		return comparableParams( link.searchParams ) === comparableParams( page.searchParams );
	}

	function isCurrentPageLink( href, pageUrl ) {
		if ( 0 === String( href ).trim().indexOf( '#' ) ) {
			return false;
		}

		var link = parseUrl( href, pageUrl );
		var page = parseUrl( pageUrl, pageUrl );

		if ( ! link || ! page || '' !== link.hash ) {
			return false;
		}

		return isSamePage( link, page );
	}

	function decodeHash( hash ) {
		var raw = hash.replace( /^#/, '' );

		try {
			return decodeURIComponent( raw );
		} catch ( error ) {
			return raw;
		}
	}

	function getAnchorId( href, pageUrl ) {
		var link = parseUrl( href, pageUrl );
		var page = parseUrl( pageUrl, pageUrl );

		if ( ! link || ! page || '' === link.hash || ! isSamePage( link, page ) ) {
			return null;
		}

		return decodeHash( link.hash );
	}

	function isMenuLink( link, menu ) {
		if ( link.closest( MENU_SELECTOR ) !== menu ) {
			return false;
		}

		if ( link.matches( ITEM_SELECTOR ) ) {
			return true;
		}

		return null !== link.closest( SUBMENU_SELECTOR );
	}

	function parentEntry( entry ) {
		return entry.parentElement ? entry.parentElement.closest( ENTRY_SELECTOR ) : null;
	}

	function isInOwnSubmenu( link, ownEntry ) {
		var submenu = link.closest( SUBMENU_SELECTOR );

		return submenu ? submenu.closest( ENTRY_SELECTOR ) === ownEntry : false;
	}

	function getAncestorEntries( link ) {
		var ownEntry = link.closest( ENTRY_SELECTOR );
		var entries = [];

		if ( ! ownEntry ) {
			return entries;
		}

		var entry = isInOwnSubmenu( link, ownEntry ) ? ownEntry : parentEntry( ownEntry );

		while ( entry ) {
			entries.push( entry );
			entry = parentEntry( entry );
		}

		return entries;
	}

	function getEntryItem( entry ) {
		return Array.from( entry.children ).find( function( child ) {
			return child.matches( ITEM_SELECTOR );
		} );
	}

	function markCurrentAncestors( menu, link ) {
		getAncestorEntries( link ).forEach( function( entry ) {
			var item = getEntryItem( entry );

			if ( ! item || item.closest( MENU_SELECTOR ) !== menu ) {
				return;
			}

			item.classList.add( ANCESTOR_CLASS );
		} );
	}

	function markPageLink( link ) {
		if ( link.matches( ITEM_SELECTOR ) ) {
			link.classList.add( CURRENT_CLASS );
		}

		link.setAttribute( 'aria-current', 'page' );
	}

	function markHashLink( link ) {
		if ( link.matches( ITEM_SELECTOR ) ) {
			link.classList.add( CURRENT_CLASS );
		}

		link.setAttribute( 'aria-current', 'location' );
	}

	function isInActiveZone( target ) {
		var half = window.innerHeight / 2;
		var rect = target.getBoundingClientRect();
		var zoneTop = target.offsetHeight > half ? half : 0;

		return ! ( rect.bottom < zoneTop || rect.top > half );
	}

	function refreshAncestors( menu ) {
		Array.from( menu.querySelectorAll( ITEM_SELECTOR + '.' + ANCESTOR_CLASS ) ).forEach( function( item ) {
			if ( item.closest( MENU_SELECTOR ) === menu ) {
				item.classList.remove( ANCESTOR_CLASS );
			}
		} );

		Array.from( menu.querySelectorAll( CURRENT_SOURCE_SELECTOR ) ).forEach( function( link ) {
			markCurrentAncestors( menu, link );
		} );
	}

	function unmarkLink( link ) {
		link.classList.remove( CURRENT_CLASS );
		link.removeAttribute( 'aria-current' );
	}

	function hasLeftTopOfPage() {
		return window.scrollY > 0 || '' !== window.location.hash;
	}

	function isScrollable() {
		return document.documentElement.scrollHeight > window.innerHeight;
	}

	function holdsPageLink( pageLinks, hasScrolled ) {
		if ( ! pageLinks.length || hasScrolled ) {
			return false;
		}

		return isScrollable();
	}

	// A target hidden with display none has no box, and the handler's observer never reports it.
	function isRendered( target ) {
		var element = target;

		while ( element ? element !== document.documentElement : false ) {
			if ( 'none' === window.getComputedStyle( element ).display ) {
				return false;
			}

			element = element.parentElement;
		}

		return true;
	}

	function isScrolledToBottom() {
		return Math.ceil( window.scrollY + window.innerHeight ) >= document.documentElement.scrollHeight;
	}

	function isInViewport( target ) {
		var rect = target.getBoundingClientRect();

		return rect.bottom > 0 ? rect.top < window.innerHeight : false;
	}

	function refreshEnclosingAncestors( menu ) {
		var outer = menu.parentElement ? menu.parentElement.closest( MENU_SELECTOR ) : null;

		while ( outer ) {
			refreshAncestors( outer );
			outer = outer.parentElement ? outer.parentElement.closest( MENU_SELECTOR ) : null;
		}
	}

	function getAnchorGroups( links, pageUrl ) {
		var groups = Object.create( null );

		links.forEach( function( link ) {
			var anchorId = getAnchorId( link.getAttribute( 'href' ), pageUrl );

			if ( anchorId ) {
				groups[ anchorId ] = ( groups[ anchorId ] || [] ).concat( link );
			}
		} );

		return groups;
	}

	// Until the handler loads nothing else updates the anchor links. Their targets are parsed later than the menu, the browser may
	// scroll to a hash late or not at all, and the visitor may scroll meanwhile, so the links follow whether their targets are in the active zone.
	function followAnchorTargets( menu, groups, pageLinks ) {
		var isDone = false;

		var lastKey = null;
		var hasScrolled = hasLeftTopOfPage();

		var sync = function() {
			var known = [];
			var missingLinks = [];
			var isParsed = 'loading' !== document.readyState;

			if ( isDone ) {
				return;
			}

			Object.keys( groups ).forEach( function( anchorId ) {
				var target = document.getElementById( anchorId );

				if ( target ) {
					known.push( { target, links: groups[ anchorId ] } );
				} else {
					missingLinks = missingLinks.concat( groups[ anchorId ] );
				}
			} );

			if ( ! known.length ? ! isParsed : false ) {
				return;
			}

			var activeLinks = [];
			var inactiveLinks = isParsed ? missingLinks.slice() : [];
			var lastEntry = null;

			known.forEach( function( entry ) {
				if ( ! isRendered( entry.target ) ) {
					inactiveLinks = inactiveLinks.concat( entry.links );
					return;
				}

				if ( ! lastEntry || entry.target.getBoundingClientRect().top > lastEntry.target.getBoundingClientRect().top ) {
					lastEntry = entry;
				}

				if ( isInActiveZone( entry.target ) ) {
					activeLinks = activeLinks.concat( entry.links );
				} else {
					inactiveLinks = inactiveLinks.concat( entry.links );
				}
			} );

			if ( lastEntry ? isScrolledToBottom() : false ) {
				if ( isInViewport( lastEntry.target ) ) {
					activeLinks = lastEntry.links.slice();
					inactiveLinks = inactiveLinks.filter( function( link ) {
						return -1 === activeLinks.indexOf( link );
					} );
				}
			}

			var hasPendingGuess = isParsed ? false : missingLinks.some( function( link ) {
				return 'location' === link.getAttribute( 'aria-current' );
			} );

			if ( hasPendingGuess ) {
				inactiveLinks = inactiveLinks.concat( activeLinks );
				activeLinks = [];
			}

			if ( holdsPageLink( pageLinks, hasScrolled ) ) {
				inactiveLinks = inactiveLinks.concat( activeLinks );
				activeLinks = [];
			}

			var allLinks = Array.from( menu.querySelectorAll( 'a[href]' ) );
			var key = activeLinks.map( function( link ) {
				return allLinks.indexOf( link );
			} ).join( ',' ) + '|' + ( isParsed ? 1 : 0 );

			if ( key === lastKey ) {
				return;
			}

			lastKey = key;
			activeLinks.forEach( markHashLink );
			inactiveLinks.forEach( unmarkLink );
			pageLinks.forEach( activeLinks.length || hasPendingGuess ? unmarkLink : markPageLink );
			refreshAncestors( menu );
			refreshEnclosingAncestors( menu );
		};

		var onScroll = function() {
			hasScrolled = true;
			sync();
		};

		var onHashChange = function() {
			hasScrolled = true;
			setTimeout( sync, 0 );
		};

		var frame = function() {
			sync();

			if ( isDone || 'loading' !== document.readyState ) {
				return;
			}

			window.requestAnimationFrame( frame );
		};

		var syncSoon = function() {
			setTimeout( sync, 0 );
		};

		var onCurrentChange = function( event ) {
			if ( event.target === menu ) {
				detach();
			}
		};

		var detach = function() {
			isDone = true;
			document.removeEventListener( 'DOMContentLoaded', syncSoon );
			window.removeEventListener( 'load', syncSoon );
			window.removeEventListener( 'scroll', onScroll );
			window.removeEventListener( 'hashchange', onHashChange );
			menu.removeEventListener( CURRENT_CHANGE_EVENT, onCurrentChange );
		};

		window.addEventListener( 'scroll', onScroll, { passive: true } );
		document.addEventListener( 'DOMContentLoaded', syncSoon );
		window.addEventListener( 'load', syncSoon );
		window.addEventListener( 'hashchange', onHashChange );
		menu.addEventListener( CURRENT_CHANGE_EVENT, onCurrentChange );
		frame();
	}

	// Before the target is parsed the browser's scroll to the hash is unknown, so the link is marked as if it had scrolled there.
	function markHashLinks( groups, pageUrl ) {
		var page = parseUrl( pageUrl, pageUrl );
		var hashId = page ? decodeHash( page.hash ) : '';
		var matches = hashId ? groups[ hashId ] || [] : [];

		matches.forEach( markHashLink );

		return matches.length > 0;
	}

	function markPageLinks( menu, pageUrl ) {
		var links = Array.from( menu.querySelectorAll( 'a[href]' ) ).filter( function( link ) {
			return isMenuLink( link, menu );
		} );
		var groups = getAnchorGroups( links, pageUrl );
		var pageLinks = links.filter( function( link ) {
			return isCurrentPageLink( link.getAttribute( 'href' ), pageUrl );
		} );

		if ( ! markHashLinks( groups, pageUrl ) ) {
			pageLinks.forEach( markPageLink );
		}

		Array.from( menu.querySelectorAll( CURRENT_SOURCE_SELECTOR ) ).forEach( function( link ) {
			markCurrentAncestors( menu, link );
		} );

		if ( Object.keys( groups ).length ) {
			followAnchorTargets( menu, groups, pageLinks );
		}
	}

	var script = document.currentScript;
	var menu = script ? script.previousElementSibling : null;

	if ( ! menu || ! menu.matches( MENU_SELECTOR ) ) {
		return;
	}

	markPageLinks( menu, window.location.href );
}() );
