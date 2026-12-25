export default class {
	loaded = {};

	wpCollectionCache = {};

	wpCollectionCallbacks = {};

	notifyCallback = null;

	fetchIcons = ( library ) => {
		fetch( library.fetchJson, { mode: 'cors' } )
			.then( ( res ) => {
				return res.json();
			} )
			.then( ( json ) => {
				library.icons = json.icons;
				return this.normalizeIconList( library );
			} );
	};

	normalizeIconList( library ) {
		const icons = {};
		let name;

		jQuery.each( library.icons, ( index, icon ) => {
			name = icon;
			if ( 'object' === typeof name ) {
				name = Object.entries( name )[ 0 ][ 0 ];
			}
			if ( ! name ) {
				return;
			}
			icons[ name ] = {
				prefix: library.prefix,
				selector: library.prefix + name.trim( ':' ),
				name: elementorCommon.helpers.upperCaseWords( name )
					.trim( ':' )
					.split( '-' )
					.join( ' ' ),
				filter: name.trim( ':' ),
				displayPrefix: library.displayPrefix || library.prefix.replace( '-', '' ),
			};
		} );

		if ( Object.keys( icons ).length ) {
			library.icons = icons;
			this.loaded[ library.name ] = true;
			elementor.iconManager.store.save( library );
			this.runCallback( library );
		}
	}

	runCallback = ( library ) => {
		if ( 'function' !== typeof this.notifyCallback ) {
			return library;
		}
		return this.notifyCallback( library );
	};

	fetchWpCollectionIcons = ( libraryConfig, callback ) => {
		const slug = libraryConfig.wpIconCollection,
			notify = ( icons ) => {
				libraryConfig.icons = icons;
				if ( 'function' === typeof callback ) {
					callback( libraryConfig );
				}
			};

		if ( Object.prototype.hasOwnProperty.call( this.wpCollectionCache, slug ) ) {
			this.loaded[ libraryConfig.name ] = true;
			notify( this.wpCollectionCache[ slug ] );
			return;
		}

		if ( this.wpCollectionCallbacks[ slug ] ) {
			this.wpCollectionCallbacks[ slug ].push( notify );
			return;
		}

		this.wpCollectionCallbacks[ slug ] = [ notify ];

		const iconsConfig = ( elementor.config && elementor.config.icons ) || {},
			headers = {};

		const finish = ( icons, cacheResult = true ) => {
			if ( cacheResult ) {
				this.wpCollectionCache[ slug ] = icons;
				this.loaded[ libraryConfig.name ] = true;
			}

			const pending = this.wpCollectionCallbacks[ slug ] || [];
			delete this.wpCollectionCallbacks[ slug ];
			pending.forEach( ( cb ) => cb( icons ) );
		};

		if ( ! iconsConfig.restUrl ) {
			finish( {}, false );
			return;
		}

		if ( iconsConfig.restNonce ) {
			headers[ 'X-WP-Nonce' ] = iconsConfig.restNonce;
		}

		const url = new URL( iconsConfig.restUrl, window.location.href );
		url.searchParams.set( 'collection', slug );

		fetch( url.toString(), {
			credentials: 'same-origin',
			headers,
		} )
			.then( ( res ) => ( res.ok ? res.json() : Promise.reject() ) )
			.then( ( items ) => {
				if ( ! Array.isArray( items ) ) {
					finish( {}, false );
					return;
				}

				const icons = {};

				items.forEach( ( item ) => {
					if ( ! item || ! item.name || ! item.content ) {
						return;
					}

					const content = elementor.helpers.sanitizeInlineSvg( item.content );
					if ( ! content ) {
						return;
					}

					icons[ item.name ] = {
						value: item.name,
						library: 'wp-icon',
						name: item.label || item.name,
						content,
						keywords: Array.isArray( item.keywords ) ? item.keywords : [],
						prefix: '',
						selector: item.name,
						displayPrefix: '',
					};
				} );

				finish( icons );
			} )
			.catch( () => finish( {}, false ) );
	};

	initIconType = ( libraryConfig, callback ) => {
		if ( libraryConfig.wpIconCollection ) {
			return this.fetchWpCollectionIcons( libraryConfig, callback );
		}

		this.notifyCallback = callback;
		const store = elementor.iconManager.store;

		if ( this.loaded[ libraryConfig.name ] ) {
			libraryConfig.icons = store.getIcons( libraryConfig );
			return this.runCallback( libraryConfig );
		}

		// Enqueue CSS
		if ( libraryConfig.enqueue ) {
			libraryConfig.enqueue.forEach( ( assetURL ) => {
				const versionAddedURL = `${ assetURL }${ libraryConfig?.ver ? '?ver=' + libraryConfig.ver : '' }`;
				elementor.helpers.enqueueEditorStylesheet( versionAddedURL );
			} );
		}

		if ( libraryConfig.url ) {
			const versionAddedURL = `${ libraryConfig.url }${ libraryConfig?.ver ? '?ver=' + libraryConfig.ver : '' }`;
			elementor.helpers.enqueueEditorStylesheet( versionAddedURL );
		}

		// Already saved an stored
		if ( store.isValid( libraryConfig ) ) {
			const data = store.get( store.getKey( libraryConfig ) );
			return this.normalizeIconList( data );
		}

		// Comes with icons
		if ( libraryConfig.icons && libraryConfig.icons.length ) {
			return this.normalizeIconList( libraryConfig );
		}

		// Get icons from via ajax
		if ( libraryConfig.fetchJson ) {
			return this.fetchIcons( libraryConfig );
		}
		// @todo: error handling
	};
}

