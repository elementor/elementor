import { __ } from '@wordpress/i18n';

const SETTINGS_FIELD_IGNORE_ATTRIBUTE = 'data-elementor-settings-save-ignore';
export const SIDEBAR_NAV_URL_ATTRIBUTE = 'data-elementor-sidebar-nav-url';
const SETTINGS_FORM_FIELD_SELECTOR = 'input, select, textarea';
const NAV_AFTER_SAVE_STORAGE_KEY = 'elementor_admin_settings_nav_after_save';
const NAV_AFTER_SAVE_INTENT_KEY = 'elementor_admin_settings_nav_after_save_intent';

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

export function isElementorAdminInAppNavigationDestination(
	destination,
	origin = window.location.origin,
) {
	try {
		const target = new URL( destination, origin );

		if ( target.origin !== origin ) {
			return false;
		}

		if ( ! target.pathname.includes( '/wp-admin/' ) ) {
			return false;
		}

		if ( target.pathname.includes( 'wp-login.php' ) ) {
			return false;
		}

		if ( 'logout' === target.searchParams.get( 'action' ) ) {
			return false;
		}

		const page = target.searchParams.get( 'page' );

		if ( ! page ) {
			return false;
		}

		return page.startsWith( 'elementor' ) || 'home_screen' === page;
	} catch ( error ) {
		return false;
	}
}

export function shouldGuardSettingsLeaveNavigation(
	destination,
	currentHref = window.location.href,
) {
	const resolved = resolveAdminNavigationUrl( destination, currentHref );

	if ( ! resolved || ! isNavigationLeavingCurrentScreen( currentHref, resolved ) ) {
		return false;
	}

	const currentOrigin = new URL( currentHref, window.location.href ).origin;

	return isElementorAdminInAppNavigationDestination( resolved, currentOrigin );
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

		this.bindEvents();
		this.bindNavigationGuard();
		this.bindSidebarNavigationGuard();
		this.patchSubmitClick();
		this.syncSubmitState();
		this.completeNavigationAfterSave();
	}

	wasSettingsJustSaved() {
		const settingsUpdated = new URLSearchParams( window.location.search ).get( 'settings-updated' );

		return 'true' === settingsUpdated || '1' === settingsUpdated;
	}

	hasSettingsSaveNotice() {
		return !! document.getElementById( 'setting-error-settings_updated' );
	}

	hasSettingsSaveErrorNotices() {
		const content = document.getElementById( 'wpbody-content' );

		if ( ! content ) {
			return false;
		}

		return !! content.querySelector( '.notice-error, .notice.is-error, .error' );
	}

	wasSettingsSavedForRedirect() {
		if ( this.hasSettingsSaveErrorNotices() ) {
			return false;
		}

		return this.hasSettingsSaveNotice();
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

			if ( ! this.shouldOfferLeaveDialog( destination ) ) {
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

	bindSidebarNavigationGuard() {
		this.onSidebarCaptureClick = ( event ) => {
			if (
				0 !== event.button ||
				event.metaKey ||
				event.ctrlKey ||
				event.shiftKey ||
				event.altKey
			) {
				return;
			}

			const sidebarRoot = event.target.closest( '#editor-one-sidebar-navigation' );

			if ( ! sidebarRoot ) {
				return;
			}

			const link = event.target.closest( 'a[href]' );

			if ( link ) {
				return;
			}

			const clickable = event.target.closest( 'button,[role="button"]' );

			if ( ! clickable || ! sidebarRoot.contains( clickable ) ) {
				return;
			}

			const destination = this.resolveSidebarNavigationUrl( clickable );

			if ( ! destination || ! this.shouldOfferLeaveDialog( destination ) ) {
				return;
			}

			if ( ! this.canShowLeavePrompt() ) {
				return;
			}

			event.preventDefault();
			event.stopImmediatePropagation();

			this.pendingNavigationUrl = destination;
			this.showLeaveDialog();
		};

		document.addEventListener( 'click', this.onSidebarCaptureClick, true );
	}

	resolveSidebarNavigationUrl( element ) {
		const link = element.closest( 'a[href]' );

		if ( link ) {
			return resolveAdminNavigationUrl( link.getAttribute( 'href' ) );
		}

		const navHost = element.closest( `[${ SIDEBAR_NAV_URL_ATTRIBUTE }]` );

		if ( navHost ) {
			const explicitUrl = navHost.getAttribute( SIDEBAR_NAV_URL_ATTRIBUTE );

			if ( explicitUrl ) {
				return resolveAdminNavigationUrl( explicitUrl );
			}
		}

		const label = element.textContent?.trim();

		if ( ! label || ! window.editorOneSidebarConfig?.menuItems ) {
			return null;
		}

		const match = this.findSidebarMenuUrlByLabel(
			window.editorOneSidebarConfig.menuItems,
			label,
		);

		return match ? resolveAdminNavigationUrl( match ) : null;
	}

	findSidebarMenuUrlByLabel( items, label ) {
		for ( const item of items ) {
			if ( item.label === label && item.url ) {
				return item.url;
			}

			if ( item.children?.length ) {
				const childMatch = this.findSidebarMenuUrlByLabel( item.children, label );

				if ( childMatch ) {
					return childMatch;
				}
			}
		}

		return null;
	}

	shouldOfferLeaveDialog( destination ) {
		if ( this.allowNavigation || ! this.isDirty() ) {
			return false;
		}

		return shouldGuardSettingsLeaveNavigation( destination );
	}

	guardNavigation( destination ) {
		const resolved = resolveAdminNavigationUrl( destination );

		if ( ! resolved || ! this.shouldOfferLeaveDialog( resolved ) ) {
			return false;
		}

		if ( ! this.canShowLeavePrompt() ) {
			return false;
		}

		this.pendingNavigationUrl = resolved;
		this.showLeaveDialog();

		return true;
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

		this.pendingNavigationUrl = null;

		if ( saveChanges ) {
			this.persistNavigationAndSubmit( destination );
			return;
		}

		this.allowNavigation = true;
		window.location.assign( destination );
	}

	persistNavigationAndSubmit( destination ) {
		sessionStorage.setItem( NAV_AFTER_SAVE_STORAGE_KEY, destination );
		sessionStorage.setItem( NAV_AFTER_SAVE_INTENT_KEY, '1' );
		this.allowNavigation = false;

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
}
