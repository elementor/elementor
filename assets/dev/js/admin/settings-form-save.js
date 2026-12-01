import { __ } from '@wordpress/i18n';

const SETTINGS_FIELD_IGNORE_ATTRIBUTE = 'data-elementor-settings-save-ignore';
const SETTINGS_FORM_FIELD_SELECTOR = 'input, select, textarea';
const NAV_AFTER_SAVE_STORAGE_KEY = 'elementor_admin_settings_nav_after_save';
const NAV_AFTER_SAVE_INTENT_KEY = 'elementor_admin_settings_nav_after_save_intent';
const SCROLL_Y_AFTER_SAVE_STORAGE_KEY = 'elementor_admin_settings_scroll_y_after_save';
const SCROLL_TARGET_STORAGE_KEY = 'elementor_admin_settings_scroll_target';
const SCROLL_ELEMENT_ID_STORAGE_KEY = 'elementor_admin_settings_scroll_element_id';
const SCROLL_TARGET_CONTAINER = 'container';
const SCROLL_TARGET_WINDOW = 'window';
const SCROLL_RESTORE_RETRY_MS = [ 0, 16, 50, 100, 200, 400, 800, 1_200 ];
const SETTINGS_SCROLL_CONTAINER_ID = 'wpbody-content';
const SETTINGS_SCROLL_Y_QUERY_KEY = 'elementor_settings_scroll_y';
const SETTINGS_SCROLL_TARGET_QUERY_KEY = 'elementor_settings_scroll_target';
const SETTINGS_SCROLL_ELEMENT_QUERY_KEY = 'elementor_settings_scroll_element';
const WP_HTTP_REFERER_FIELD_NAME = '_wp_http_referer';

export function resolveSettingsScrollElement( form = document.getElementById( 'elementor-settings-form' ) ) {
	const wpBodyContent = document.getElementById( SETTINGS_SCROLL_CONTAINER_ID );

	if ( wpBodyContent ) {
		const { overflowY } = window.getComputedStyle( wpBodyContent );

		if (
			wpBodyContent.scrollHeight > wpBodyContent.clientHeight &&
			( 'auto' === overflowY || 'scroll' === overflowY || 'overlay' === overflowY )
		) {
			return wpBodyContent;
		}
	}

	let element = form?.parentElement;

	while ( element && element !== document.body ) {
		const { overflowY } = window.getComputedStyle( element );
		const canScroll = element.scrollHeight > element.clientHeight;

		if ( canScroll && ( 'auto' === overflowY || 'scroll' === overflowY || 'overlay' === overflowY ) ) {
			return element;
		}

		element = element.parentElement;
	}

	return null;
}

export function getDocumentScrollPosition() {
	return window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
}

export function getSettingsScrollTarget( form ) {
	return resolveSettingsScrollElement( form ) ? SCROLL_TARGET_CONTAINER : SCROLL_TARGET_WINDOW;
}

export function getSettingsScrollPosition( form = document.getElementById( 'elementor-settings-form' ) ) {
	const scrollElement = resolveSettingsScrollElement( form );

	return scrollElement ? scrollElement.scrollTop : getDocumentScrollPosition();
}

export function getSettingsScrollContainer() {
	return resolveSettingsScrollElement();
}

export function setSettingsScrollPosition( scrollY, target, scrollElementId = null ) {
	if ( SCROLL_TARGET_CONTAINER === target ) {
		const scrollElement = scrollElementId
			? document.getElementById( scrollElementId )
			: document.getElementById( SETTINGS_SCROLL_CONTAINER_ID );

		if ( scrollElement ) {
			scrollElement.scrollTop = scrollY;

			if ( 'function' === typeof scrollElement.scrollTo ) {
				scrollElement.scrollTo( {
					left: 0,
					top: scrollY,
					behavior: 'auto',
				} );
			}
		}

		return;
	}

	document.documentElement.scrollTop = scrollY;
	document.body.scrollTop = scrollY;

	window.scrollTo( {
		left: 0,
		top: scrollY,
		behavior: 'auto',
	} );
}

export function captureSettingsScrollState( form = document.getElementById( 'elementor-settings-form' ) ) {
	const scrollElement = resolveSettingsScrollElement( form );

	if ( scrollElement ) {
		return {
			scrollElementId: scrollElement.id || SETTINGS_SCROLL_CONTAINER_ID,
			scrollTarget: SCROLL_TARGET_CONTAINER,
			scrollY: scrollElement.scrollTop,
		};
	}

	return {
		scrollElementId: null,
		scrollTarget: SCROLL_TARGET_WINDOW,
		scrollY: getDocumentScrollPosition(),
	};
}

export function appendScrollStateToSettingsReferer( form, scrollState ) {
	const refererInput = form?.querySelector( `input[name="${ WP_HTTP_REFERER_FIELD_NAME }"]` );

	if ( ! refererInput?.value ) {
		return;
	}

	try {
		const refererUrl = new URL( refererInput.value, window.location.origin );

		refererUrl.searchParams.set( SETTINGS_SCROLL_Y_QUERY_KEY, String( scrollState.scrollY ) );
		refererUrl.searchParams.set( SETTINGS_SCROLL_TARGET_QUERY_KEY, scrollState.scrollTarget );

		if ( scrollState.scrollElementId ) {
			refererUrl.searchParams.set( SETTINGS_SCROLL_ELEMENT_QUERY_KEY, scrollState.scrollElementId );
		} else {
			refererUrl.searchParams.delete( SETTINGS_SCROLL_ELEMENT_QUERY_KEY );
		}

		if ( window.location.hash ) {
			refererUrl.hash = window.location.hash;
		}

		refererInput.value = `${ refererUrl.pathname }${ refererUrl.search }${ refererUrl.hash }`;
	} catch ( error ) {
		return;
	}
}

export function readScrollStateFromLocation() {
	const searchParams = new URLSearchParams( window.location.search );
	const scrollYParam = searchParams.get( SETTINGS_SCROLL_Y_QUERY_KEY );

	if ( null === scrollYParam ) {
		return null;
	}

	const scrollY = Number.parseInt( scrollYParam, 10 );

	if ( Number.isNaN( scrollY ) ) {
		return null;
	}

	const scrollTarget = searchParams.get( SETTINGS_SCROLL_TARGET_QUERY_KEY );
	const scrollElementId = searchParams.get( SETTINGS_SCROLL_ELEMENT_QUERY_KEY );

	return {
		scrollElementId,
		scrollTarget: SCROLL_TARGET_CONTAINER === scrollTarget ? SCROLL_TARGET_CONTAINER : SCROLL_TARGET_WINDOW,
		scrollY,
	};
}

export function clearScrollStateFromLocation() {
	const url = new URL( window.location.href );

	url.searchParams.delete( SETTINGS_SCROLL_Y_QUERY_KEY );
	url.searchParams.delete( SETTINGS_SCROLL_TARGET_QUERY_KEY );
	url.searchParams.delete( SETTINGS_SCROLL_ELEMENT_QUERY_KEY );

	window.history.replaceState( {}, '', `${ url.pathname }${ url.search }${ url.hash }` );
}

export function persistSettingsScrollPosition( form = document.getElementById( 'elementor-settings-form' ) ) {
	const scrollState = captureSettingsScrollState( form );

	sessionStorage.setItem( SCROLL_Y_AFTER_SAVE_STORAGE_KEY, String( scrollState.scrollY ) );
	sessionStorage.setItem( SCROLL_TARGET_STORAGE_KEY, scrollState.scrollTarget );

	if ( scrollState.scrollElementId ) {
		sessionStorage.setItem( SCROLL_ELEMENT_ID_STORAGE_KEY, scrollState.scrollElementId );
	} else {
		sessionStorage.removeItem( SCROLL_ELEMENT_ID_STORAGE_KEY );
	}

	appendScrollStateToSettingsReferer( form, scrollState );
}

export function serializeSettingsForm( form ) {
	if ( ! form ) {
		return '';
	}

	const entries = [];

	form.querySelectorAll( SETTINGS_FORM_FIELD_SELECTOR ).forEach( ( field ) => {
		if ( ! field.name || field.disabled || field.hasAttribute( SETTINGS_FIELD_IGNORE_ATTRIBUTE ) ) {
			return;
		}

		const fieldType = ( field.type || '' ).toLowerCase();

		if ( 'submit' === fieldType || 'button' === fieldType || 'reset' === fieldType || 'file' === fieldType ) {
			return;
		}

		if ( 'checkbox' === fieldType || 'radio' === fieldType ) {
			if ( ! field.checked ) {
				return;
			}
		}

		entries.push( [ field.name, field.value ] );
	} );

	entries.sort( ( entryA, entryB ) => {
		const nameCompare = entryA[ 0 ].localeCompare( entryB[ 0 ] );

		if ( 0 !== nameCompare ) {
			return nameCompare;
		}

		return String( entryA[ 1 ] ).localeCompare( String( entryB[ 1 ] ) );
	} );

	return entries.map( ( [ name, value ] ) => `${ name }\u0000${ value }` ).join( '\n' );
}

export function resolveAdminNavigationUrl( href, baseHref = window.location.href ) {
	try {
		return new URL( href, baseHref ).href;
	} catch ( error ) {
		return null;
	}
}

export function isNavigationLeavingCurrentScreen( currentHref, targetHref ) {
	const origin = window.location.origin;
	const current = new URL( currentHref, origin );
	const target = new URL( targetHref, origin );

	if ( target.origin !== current.origin ) {
		return true;
	}

	if ( target.pathname !== current.pathname ) {
		return true;
	}

	const currentPage = current.searchParams.get( 'page' );
	const targetPage = target.searchParams.get( 'page' );

	return currentPage !== targetPage;
}

export function isSafeAdminNavigationDestination( destination, origin = window.location.origin ) {
	try {
		const target = new URL( destination );

		if ( target.origin !== origin ) {
			return false;
		}

		return target.pathname.includes( '/wp-admin/' );
	} catch ( error ) {
		return false;
	}
}

const SCREEN_NAV_BODIES = {
	settings: __(
		'You have unsaved changes on Settings. Save your changes before leaving, or discard them to continue.',
		'elementor',
	),
	tools: __(
		'You have unsaved changes on Tools. Save your changes before leaving, or discard them to continue.',
		'elementor',
	),
	'role-manager': __(
		'You have unsaved changes in Role Manager. Save your changes before leaving, or discard them to continue.',
		'elementor',
	),
};

export default class SettingsFormSave {
	constructor( form ) {
		this.form = form;
		this.submitButton = form.querySelector( '#submit' );
		this.baseline = serializeSettingsForm( form );
		this.allowNavigation = false;
		this.pendingNavigationUrl = null;

		this.enableManualScrollRestoration();

		this.bindEvents();
		this.bindScrollPersistence();
		this.bindNavigationGuard();
		this.patchSubmitClick();
		this.syncSubmitState();
		window.requestAnimationFrame( () => this.restoreScrollAfterSave() );
		this.completeNavigationAfterSave();
	}

	enableManualScrollRestoration() {
		if ( 'scrollRestoration' in window.history ) {
			window.history.scrollRestoration = 'manual';
		}
	}

	wasSettingsJustSaved() {
		const settingsUpdated = new URLSearchParams( window.location.search ).get( 'settings-updated' );

		return 'true' === settingsUpdated || '1' === settingsUpdated;
	}

	hasSettingsSaveNotice() {
		return !! document.getElementById( 'setting-error-settings_updated' );
	}

	wasSettingsSavedForRedirect() {
		return this.wasSettingsJustSaved() || this.hasSettingsSaveNotice();
	}

	clearNavigationAfterSaveStorage() {
		sessionStorage.removeItem( NAV_AFTER_SAVE_STORAGE_KEY );
		sessionStorage.removeItem( NAV_AFTER_SAVE_INTENT_KEY );
	}

	completeNavigationAfterSave() {
		const destination = sessionStorage.getItem( NAV_AFTER_SAVE_STORAGE_KEY );
		const hasNavIntent = '1' === sessionStorage.getItem( NAV_AFTER_SAVE_INTENT_KEY );

		if ( ! destination || ! hasNavIntent ) {
			return;
		}

		if ( ! this.wasSettingsSavedForRedirect() ) {
			this.clearNavigationAfterSaveStorage();
			return;
		}

		if ( ! isSafeAdminNavigationDestination( destination ) ) {
			this.clearNavigationAfterSaveStorage();
			return;
		}

		this.clearNavigationAfterSaveStorage();
		this.allowNavigation = true;
		window.location.assign( destination );
	}

	bindEvents() {
		this.onFormInput = () => this.syncSubmitState();

		this.form.addEventListener( 'input', this.onFormInput );
		this.form.addEventListener( 'change', this.onFormInput );

		this.onFormSubmit = ( event ) => {
			this.syncSubmitState();

			if ( this.submitButton?.disabled ) {
				event.preventDefault();
				event.stopImmediatePropagation();
				return;
			}

			this.allowNavigation = true;
			persistSettingsScrollPosition( this.form );
		};

		this.form.addEventListener( 'submit', this.onFormSubmit, true );

		this.onBeforeUnload = ( event ) => {
			if ( this.allowNavigation || ! this.isDirty() ) {
				return;
			}

			event.preventDefault();
			event.returnValue = '';
		};

		window.addEventListener( 'beforeunload', this.onBeforeUnload );
	}

	bindScrollPersistence() {
		let scrollRememberRaf = null;

		const rememberScroll = () => {
			scrollRememberRaf = null;

			if ( ! this.isDirty() ) {
				return;
			}

			persistSettingsScrollPosition( this.form );
		};

		const scheduleRememberScroll = () => {
			if ( scrollRememberRaf ) {
				return;
			}

			scrollRememberRaf = window.requestAnimationFrame( rememberScroll );
		};

		const scrollElement = resolveSettingsScrollElement( this.form );
		scrollElement?.addEventListener( 'scroll', scheduleRememberScroll, { passive: true } );
		window.addEventListener( 'scroll', scheduleRememberScroll, { passive: true } );

		this.submitButton?.addEventListener( 'pointerdown', () => {
			if ( ! this.submitButton.disabled ) {
				persistSettingsScrollPosition( this.form );
			}
		}, true );
	}

	isDirty() {
		return this.form.classList.contains( 'elementor-settings-form-is-dirty' );
	}

	bindNavigationGuard() {
		this.onDocumentClick = ( event ) => {
			if ( this.allowNavigation || ! this.isDirty() ) {
				return;
			}

			if (
				0 !== event.button ||
				event.metaKey ||
				event.ctrlKey ||
				event.shiftKey ||
				event.altKey
			) {
				return;
			}

			const link = event.target.closest( 'a[href]' );

			if ( ! link || link.isContentEditable ) {
				return;
			}

			if ( '_blank' === link.target || link.hasAttribute( 'download' ) ) {
				return;
			}

			const href = link.getAttribute( 'href' );

			if ( ! href || href.startsWith( '#' ) ) {
				return;
			}

			const destination = resolveAdminNavigationUrl( href );

			if ( ! destination || ! isNavigationLeavingCurrentScreen( window.location.href, destination ) ) {
				return;
			}

			if ( ! this.canShowLeavePrompt() ) {
				return;
			}

			event.preventDefault();
			event.stopPropagation();

			this.pendingNavigationUrl = destination;
			this.showLeaveDialog();
		};

		document.addEventListener( 'click', this.onDocumentClick, true );
	}

	canShowLeavePrompt() {
		if ( elementorCommon?.dialogsManager ) {
			return true;
		}

		return 'function' === typeof window.confirm;
	}

	getLeaveDialogMessage() {
		const screenKey = this.form.dataset.navScreen || 'settings';

		return SCREEN_NAV_BODIES[ screenKey ] || SCREEN_NAV_BODIES.settings;
	}

	showLeaveDialog() {
		const destination = this.pendingNavigationUrl;

		if ( ! destination ) {
			return;
		}

		if ( elementorCommon?.dialogsManager ) {
			this.showElementorLeaveDialog( destination );
			return;
		}

		this.showNativeLeaveDialog( destination );
	}

	showElementorLeaveDialog( destination ) {
		elementorCommon.dialogsManager.createWidget( 'confirm', {
			className: 'elementor-settings-unsaved-dialog',
			headerMessage: __( 'You have unsaved changes', 'elementor' ),
			message: this.getLeaveDialogMessage(),
			closeButton: true,
			closeButtonOptions: {
				iconClass: 'eicon-close',
				attributes: {
					'aria-label': __( 'Close', 'elementor' ),
					class: 'dialog-close-button',
					href: '#',
					role: 'button',
					tabindex: 0,
				},
			},
			strings: {
				confirm: __( 'Save changes', 'elementor' ),
				cancel: __( 'Discard', 'elementor' ),
			},
			defaultOption: 'confirm',
			onConfirm: () => {
				this.persistNavigationAndSubmit( destination );
			},
			onCancel: () => {
				this.allowNavigation = true;
				window.location.assign( destination );
			},
			onHide: () => {
				this.pendingNavigationUrl = null;
			},
		} ).show();
	}

	showNativeLeaveDialog( destination ) {
		/* eslint-disable no-alert -- Fallback when dialogsManager is unavailable. */
		const saveChanges = window.confirm(
			`${ __( 'You have unsaved changes', 'elementor' ) }\n\n${ this.getLeaveDialogMessage() }\n\n${ __( 'Save your changes before leaving?', 'elementor' ) }`,
		);
		/* eslint-enable no-alert */

		if ( saveChanges ) {
			this.persistNavigationAndSubmit( destination );
			return;
		}

		/* eslint-disable-next-line no-alert */
		const discardChanges = window.confirm(
			__( 'Discard unsaved changes and leave this page?', 'elementor' ),
		);

		this.pendingNavigationUrl = null;

		if ( discardChanges ) {
			this.allowNavigation = true;
			window.location.assign( destination );
		}
	}

	persistNavigationAndSubmit( destination ) {
		sessionStorage.setItem( NAV_AFTER_SAVE_STORAGE_KEY, destination );
		sessionStorage.setItem( NAV_AFTER_SAVE_INTENT_KEY, '1' );
		this.allowNavigation = true;

		if ( 'function' === typeof this.form.requestSubmit ) {
			this.form.requestSubmit( this.submitButton );
		} else {
			this.submitButton?.click();
		}
	}

	patchSubmitClick() {
		if ( ! this.submitButton ) {
			return;
		}

		const nativeClick = this.submitButton.click.bind( this.submitButton );

		this.submitButton.click = () => {
			this.syncSubmitState();

			if ( ! this.submitButton.disabled ) {
				persistSettingsScrollPosition( this.form );
				this.allowNavigation = true;
				nativeClick();
			}
		};
	}

	syncSubmitState() {
		if ( ! this.submitButton ) {
			return;
		}

		const hasChanges = serializeSettingsForm( this.form ) !== this.baseline;

		this.submitButton.disabled = ! hasChanges;
		this.submitButton.setAttribute( 'aria-disabled', hasChanges ? 'false' : 'true' );
		this.form.classList.toggle( 'elementor-settings-form-is-dirty', hasChanges );

		if ( ! hasChanges && this.wasSettingsJustSaved() ) {
			this.baseline = serializeSettingsForm( this.form );
		}
	}

	resetBaseline() {
		this.baseline = serializeSettingsForm( this.form );
		this.syncSubmitState();
	}

	restoreScrollAfterSave() {
		if ( ! this.wasSettingsJustSaved() ) {
			return;
		}

		const urlScroll = readScrollStateFromLocation();

		if ( urlScroll ) {
			this.pinScrollPosition(
				urlScroll.scrollY,
				urlScroll.scrollTarget,
				urlScroll.scrollElementId,
			);
			clearScrollStateFromLocation();
			return;
		}

		const storedScrollY = sessionStorage.getItem( SCROLL_Y_AFTER_SAVE_STORAGE_KEY );

		if ( null === storedScrollY ) {
			return;
		}

		const scrollTarget = sessionStorage.getItem( SCROLL_TARGET_STORAGE_KEY );
		const scrollElementId = sessionStorage.getItem( SCROLL_ELEMENT_ID_STORAGE_KEY );

		sessionStorage.removeItem( SCROLL_Y_AFTER_SAVE_STORAGE_KEY );
		sessionStorage.removeItem( SCROLL_TARGET_STORAGE_KEY );
		sessionStorage.removeItem( SCROLL_ELEMENT_ID_STORAGE_KEY );

		const scrollY = Number.parseInt( storedScrollY, 10 );

		if ( Number.isNaN( scrollY ) ) {
			return;
		}

		const resolvedTarget = SCROLL_TARGET_WINDOW === scrollTarget || SCROLL_TARGET_CONTAINER === scrollTarget
			? scrollTarget
			: getSettingsScrollTarget( this.form );

		this.pinScrollPosition( scrollY, resolvedTarget, scrollElementId );
	}

	pinScrollPosition( scrollY, scrollTarget, scrollElementId ) {
		const applyScroll = () => {
			setSettingsScrollPosition( scrollY, scrollTarget, scrollElementId );
		};

		SCROLL_RESTORE_RETRY_MS.forEach( ( delayMs ) => {
			window.setTimeout( applyScroll, delayMs );
		} );

		window.addEventListener( 'load', applyScroll, { once: true } );
		window.addEventListener( 'pageshow', applyScroll, { once: true } );
	}
}
