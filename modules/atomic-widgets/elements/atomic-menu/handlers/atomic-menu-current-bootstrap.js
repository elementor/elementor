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
			item.classList.remove( ANCESTOR_CLASS );
		} );

		Array.from( menu.querySelectorAll( CURRENT_SOURCE_SELECTOR ) ).forEach( function( link ) {
			markCurrentAncestors( menu, link );
		} );
	}

	function unmarkHashLinks( menu, links ) {
		links.forEach( function( link ) {
			link.classList.remove( CURRENT_CLASS );
			link.removeAttribute( 'aria-current' );
		} );

		refreshAncestors( menu );
	}

	// Until the handler loads nothing else updates the hash link. The browser may scroll to the hash late or not at all,
	// and the visitor may scroll away, so the link follows whether its target is in the active zone.
	function followHashTarget( menu, links, hashId ) {
		var isDone = false;

		var sync = function() {
			var target = document.getElementById( hashId );

			if ( isDone || ! target ) {
				return;
			}

			if ( isInActiveZone( target ) ) {
				links.forEach( markHashLink );
				refreshAncestors( menu );
			} else {
				unmarkHashLinks( menu, links );
			}
		};

		var syncAfterLoad = function() {
			setTimeout( sync, 0 );
		};

		var onHashChange = function() {
			unmarkHashLinks( menu, links );
			detach();
		};

		var detach = function() {
			isDone = true;
			window.removeEventListener( 'load', syncAfterLoad );
			window.removeEventListener( 'scroll', sync );
			window.removeEventListener( 'hashchange', onHashChange );
			menu.removeEventListener( CURRENT_CHANGE_EVENT, detach );
		};

		window.addEventListener( 'scroll', sync, { passive: true } );
		window.addEventListener( 'load', syncAfterLoad );
		window.addEventListener( 'hashchange', onHashChange );
		menu.addEventListener( CURRENT_CHANGE_EVENT, detach );
	}

	// The browser has already scrolled to the hash, so its target is in view and the handler's observer would pick the same links.
	function markHashLinks( menu, links, pageUrl ) {
		var page = parseUrl( pageUrl, pageUrl );
		var hashId = page ? decodeHash( page.hash ) : '';

		if ( ! hashId ) {
			return false;
		}

		var matches = links.filter( function( link ) {
			return hashId === getAnchorId( link.getAttribute( 'href' ), pageUrl );
		} );

		matches.forEach( markHashLink );

		if ( matches.length ) {
			followHashTarget( menu, matches, hashId );
		}

		return matches.length > 0;
	}

	function markPageLinks( menu, pageUrl ) {
		var links = Array.from( menu.querySelectorAll( 'a[href]' ) ).filter( function( link ) {
			return isMenuLink( link, menu );
		} );

		if ( ! markHashLinks( menu, links, pageUrl ) ) {
			links.forEach( function( link ) {
				if ( isCurrentPageLink( link.getAttribute( 'href' ), pageUrl ) ) {
					markPageLink( link );
				}
			} );
		}

		Array.from( menu.querySelectorAll( CURRENT_SOURCE_SELECTOR ) ).forEach( function( link ) {
			markCurrentAncestors( menu, link );
		} );
	}

	var script = document.currentScript;
	var menu = script ? script.previousElementSibling : null;

	if ( ! menu || ! menu.matches( MENU_SELECTOR ) ) {
		return;
	}

	markPageLinks( menu, window.location.href );
}() );
