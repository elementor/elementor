import * as React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
	__useActiveDocument as useActiveDocument,
	__useActiveDocumentActions as useActiveDocumentActions,
} from '@elementor/editor-documents';
import {
	ELEMENTS_PANEL_SELECTION,
	setElementsPanelSelection,
	useOnSwitchToLegacyElementsPanel,
} from '@elementor/editor-elements-panel';
import { __useOpenPanelId as useOpenPanelId, useOnFinderOpenPanel } from '@elementor/editor-panels';
import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';
import { SaveChangesDialog, ThemeProvider, useDialog } from '@elementor/editor-ui';
import {
	__privateListenTo as listenTo,
	__privateOpenRoute as openRoute,
	routeOpenEvent,
} from '@elementor/editor-v1-adapters';
import { __ } from '@wordpress/i18n';

import { usePanelActions, usePanelStatus } from '../design-system-panel';
import { captureOpenContext, skipElementsPanelRestore } from '../design-system-session';
import {
	type DesignSystemTab,
	getActiveDesignSystemView,
	setPendingDesignSystemHome,
	setPendingDesignSystemTab,
} from '../initial-tab';
import { leaveDesignSystem } from '../leave-design-system';
import { requestLeave } from '../leave-requester';

const V1_ELEMENTS_PANEL_ROUTE = 'panel/elements/categories';
const EVENT_OPEN_DEFAULTS = 'elementor/open-default-styles';
const EVENT_OPEN_VARIABLES = 'elementor/open-variables-manager';
const EVENT_OPEN_CLASSES = 'elementor/open-global-classes-manager';
const EVENT_TOGGLE = 'elementor/toggle-design-system';
const EVENT_SET_TAB = 'elementor/design-system/set-tab';
const EVENT_GO_HOME = 'elementor/design-system/go-home';

const ACTIVE_PANEL_PARAM = 'active-panel';
const PANEL_ID = 'design-system';
const LEGACY_DEFAULT_STYLES_PANEL = 'default-styles';
const LEGACY_GLOBAL_CLASSES_PANEL = 'global-classes-manager';
const LEGACY_VARIABLES_PANEL = 'variables-manager';

const OPEN_EVENT_BY_TAB: Record< DesignSystemTab, string > = {
	defaults: EVENT_OPEN_DEFAULTS,
	variables: EVENT_OPEN_VARIABLES,
	classes: EVENT_OPEN_CLASSES,
};

export function DesignSystemEntrypoints() {
	const { open, close } = usePanelActions();
	const { isOpen } = usePanelStatus();

	const document = useActiveDocument();
	const { save: saveDocument } = useActiveDocumentActions();
	const { open: openSaveDialog, close: closeSaveDialog, isOpen: isSaveDialogOpen } = useDialog();

	const documentRef = useRef( document );
	documentRef.current = document;

	const pendingOpenRef = useRef< ( () => void ) | null >( null );

	const gatedOpen = useCallback(
		( onClean: () => void ) => {
			if ( documentRef.current?.isDirty ) {
				pendingOpenRef.current = onClean;
				openSaveDialog();
				return;
			}

			onClean();
		},
		[ openSaveDialog ]
	);

	const handleSaveAndContinue = useCallback( async () => {
		try {
			await saveDocument();
			closeSaveDialog();
			pendingOpenRef.current?.();
			pendingOpenRef.current = null;
		} catch {
			// Keep dialog open;
		}
	}, [ saveDocument, closeSaveDialog ] );

	const handleStayHere = useCallback( () => {
		closeSaveDialog();
		pendingOpenRef.current = null;
	}, [ closeSaveDialog ] );

	const isOpenRef = useRef( isOpen );
	isOpenRef.current = isOpen;

	useOnFinderOpenPanel( PANEL_ID, () => {
		const isOnHome = isOpenRef.current && getActiveDesignSystemView() === null;

		if ( ! isOnHome ) {
			setElementsPanelSelection( ELEMENTS_PANEL_SELECTION.ATOMIC );
			window.dispatchEvent( new CustomEvent( EVENT_TOGGLE, { detail: { home: true } } ) );
		}
	} );

	useOnSwitchToLegacyElementsPanel( () => {
		if ( isEditorExperienceEnabled() && isOpenRef.current ) {
			requestLeave( () => {
				// The Legacy panel opens next, so the atomic panel would never consume a restore tab.
				skipElementsPanelRestore();
				void close();
			} );
		}
	} );

	// Watch the panel store, not `isOpen`: `isOpen` also turns false when only the edit mode changes (Ctrl+P preview).
	const isDesignSystemInStore = useOpenPanelId() === PANEL_ID;
	const wasInStoreRef = useRef( isDesignSystemInStore );

	useEffect( () => {
		if ( isEditorExperienceEnabled() && wasInStoreRef.current && ! isDesignSystemInStore ) {
			// The panel left the store without its own close(): another rail item, a route change or a document switch.
			leaveDesignSystem( { restoreContext: false } ).catch( () => {} );
		}

		wasInStoreRef.current = isDesignSystemInStore;
	}, [ isDesignSystemInStore ] );

	useEffect( () => {
		const handler = ( event: Event ) => {
			const detail = ( event as CustomEvent< { tab?: DesignSystemTab; home?: true; close?: true } > ).detail;

			if ( detail?.close ) {
				if ( isOpenRef.current ) {
					requestLeave( () => void close() );
				}

				return;
			}

			if ( detail?.home ) {
				if ( isOpenRef.current && getActiveDesignSystemView() === null ) {
					requestLeave( () => void close() );
					return;
				}

				if ( isOpenRef.current ) {
					window.dispatchEvent( new CustomEvent( EVENT_GO_HOME ) );
					return;
				}

				gatedOpen( () => {
					captureOpenContext();
					pendingHomeRef.current = true;
					openRoute( V1_ELEMENTS_PANEL_ROUTE );
				} );
				return;
			}

			const tab = detail?.tab;
			if ( tab !== 'defaults' && tab !== 'variables' && tab !== 'classes' ) {
				return;
			}

			if ( isOpenRef.current && getActiveDesignSystemView() === tab ) {
				requestLeave( () => void close() );
				return;
			}

			if ( isOpenRef.current ) {
				window.dispatchEvent( new CustomEvent( EVENT_SET_TAB, { detail: { tab } } ) );
				return;
			}

			gatedOpen( () => {
				window.dispatchEvent( new CustomEvent( OPEN_EVENT_BY_TAB[ tab ] ) );
			} );
		};

		window.addEventListener( EVENT_TOGGLE, handler as EventListener );

		return () => {
			window.removeEventListener( EVENT_TOGGLE, handler as EventListener );
		};
	}, [ close, gatedOpen ] );

	const pendingTabRef = useRef< DesignSystemTab | null >( null );
	const pendingHomeRef = useRef( false );
	const [ readyToOpenFromEvent, setReadyToOpenFromEvent ] = useState( false );

	useEffect( () => {
		if ( readyToOpenFromEvent ) {
			setReadyToOpenFromEvent( false );
			void open();
		}
	}, [ readyToOpenFromEvent, open ] );

	useEffect( () => {
		return listenTo( routeOpenEvent( V1_ELEMENTS_PANEL_ROUTE ), () => {
			if ( pendingHomeRef.current ) {
				pendingHomeRef.current = false;
				setPendingDesignSystemHome();
				setReadyToOpenFromEvent( true );
				return;
			}

			const tab = pendingTabRef.current;
			if ( tab ) {
				pendingTabRef.current = null;
				setPendingDesignSystemTab( tab );
				setReadyToOpenFromEvent( true );
			}
		} );
	}, [] );

	useEffect( () => {
		const bind = ( eventName: string, tab: DesignSystemTab ) => {
			const handler = () => {
				// Already open (e.g. the duplicate-label dialog after a save): keep the captured context and don't
				// round-trip through the route, which would end the session and re-capture it as 'other'.
				if ( isOpenRef.current ) {
					window.dispatchEvent( new CustomEvent( EVENT_SET_TAB, { detail: { tab } } ) );
					return;
				}

				captureOpenContext();
				pendingTabRef.current = tab;
				openRoute( V1_ELEMENTS_PANEL_ROUTE );
			};

			window.addEventListener( eventName, handler );

			return () => window.removeEventListener( eventName, handler );
		};

		const unlistenDefaults = bind( EVENT_OPEN_DEFAULTS, 'defaults' );
		const unlistenVariables = bind( EVENT_OPEN_VARIABLES, 'variables' );
		const unlistenClasses = bind( EVENT_OPEN_CLASSES, 'classes' );

		return () => {
			unlistenDefaults();
			unlistenVariables();
			unlistenClasses();
		};
	}, [] );

	const hasOpenedFromUrl = useRef( false );

	useEffect( () => {
		const urlParams = new URLSearchParams( window.location.search );
		const activePanel = urlParams.get( ACTIVE_PANEL_PARAM );

		if ( ! activePanel ) {
			return;
		}

		let targetTab: DesignSystemTab | null = null;
		let openHome = false;

		if ( activePanel === PANEL_ID ) {
			const tab = urlParams.get( 'design-system-tab' );
			if ( tab === 'classes' ) {
				targetTab = 'classes';
			} else if ( tab === 'variables' ) {
				targetTab = 'variables';
			} else if ( tab === 'defaults' ) {
				targetTab = 'defaults';
			} else {
				openHome = true;
			}
		} else if ( activePanel === LEGACY_DEFAULT_STYLES_PANEL ) {
			targetTab = 'defaults';
		} else if ( activePanel === LEGACY_GLOBAL_CLASSES_PANEL ) {
			targetTab = 'classes';
		} else if ( activePanel === LEGACY_VARIABLES_PANEL ) {
			targetTab = 'variables';
		} else {
			return;
		}

		const cleanup = listenTo( routeOpenEvent( V1_ELEMENTS_PANEL_ROUTE ), () => {
			if ( hasOpenedFromUrl.current ) {
				return;
			}

			hasOpenedFromUrl.current = true;

			requestAnimationFrame( () => {
				if ( openHome ) {
					setPendingDesignSystemHome();
				} else if ( targetTab ) {
					setPendingDesignSystemTab( targetTab );
				}
				gatedOpen( () => {
					captureOpenContext();
					void open();
				} );
			} );
		} );

		return cleanup;
	}, [ open, gatedOpen ] );

	return isSaveDialogOpen ? (
		<ThemeProvider>
			<SaveChangesDialog>
				<SaveChangesDialog.Title>{ __( 'You have unsaved changes', 'elementor' ) }</SaveChangesDialog.Title>
				<SaveChangesDialog.Content>
					<SaveChangesDialog.ContentText sx={ { mb: 2 } }>
						{ __(
							"To open the Design System, save your page first. You can't continue without saving.",
							'elementor'
						) }
					</SaveChangesDialog.ContentText>
				</SaveChangesDialog.Content>
				<SaveChangesDialog.Actions
					actions={ {
						cancel: {
							label: __( 'Stay here', 'elementor' ),
							action: handleStayHere,
						},
						confirm: {
							label: __( 'Save & Continue', 'elementor' ),
							action: handleSaveAndContinue,
						},
					} }
				/>
			</SaveChangesDialog>
		</ThemeProvider>
	) : null;
}
