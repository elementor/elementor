import * as React from 'react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
	consumeElementsPanelRestoreTab,
	type ElementsPanelTab,
	publishElementsPanelTab,
	useInjectedTabs,
} from '@elementor/editor-elements-panel';
import { Panel, PanelBody, PanelHeader, PanelStickyPromotion } from '@elementor/editor-panels';
import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';
import { Box, ErrorBoundary, Tab, Tabs, Typography, useTabs } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { SET_TAB_EVENT } from '../consts';
import { hasPerfectScrollbar, usePerfectScrollbar } from '../hooks/use-perfect-scrollbar';
import { getGridColumnCount } from '../utils/get-grid-column-count';
import { getNavigationTarget } from '../utils/get-navigation-target';
import { trackTabClicked } from '../utils/tracking';
import { AtomicPanelFallback } from './atomic-panel-fallback';
import { ElementsPanelSwitcher, type ElementsPanelSwitcherProps } from './elements-panel-switcher';
import { ElementsTab } from './elements-tab';
import { MyWidgetsTab } from './my-widgets/my-widgets-tab';

// Defined in the editor's panel styles; fades the panel in when it opens.
const ENTER_CLASS = 'e-elements-panel-enter';

const HEADER_SX = {
	justifyContent: 'space-between',
	boxSizing: 'border-box',
	height: 48,
	gap: 0,
	pl: 2,
	flexShrink: 0,
	borderBottom: 1,
	borderColor: 'divider',
};

const TABS_SX = {
	flexShrink: 0,
	minHeight: 42,
	borderBottom: 1,
	borderColor: 'divider',
	'& .MuiTabs-indicator': { height: 3, backgroundColor: 'text.primary' },
	'& .MuiTab-root.MuiTab-root': {
		minHeight: 41,
		py: 0,
		fontSize: 12,
		fontWeight: 400,
		letterSpacing: 'normal',
		textTransform: 'none',
		color: 'text.secondary',
		'&.Mui-selected': { color: 'text.primary' },
	},
};

const PANEL_BODY_SX = { position: 'relative', height: 'auto', flex: 1, minHeight: 0 };

type AtomicElementsPanelProps = Omit< ElementsPanelSwitcherProps, 'value' > & {
	close: () => Promise< void >;
};

export function AtomicElementsPanel( { close, ...switcherProps }: AtomicElementsPanelProps ) {
	const [ initialTab ] = useState< ElementsPanelTab >( () => consumeElementsPanelRestoreTab() ?? 'elements' );
	const { getTabsProps, getTabProps, getTabPanelProps } = useTabs< ElementsPanelTab >( initialTab );
	const { value: currentTab, onChange: setCurrentTab } = getTabsProps();

	useEffect( () => {
		publishElementsPanelTab( currentTab );
	}, [ currentTab ] );

	const injectedTabs = useInjectedTabs();
	const contentRef = usePerfectScrollbar();
	const elementsPanelRef = useRef< HTMLDivElement >( null );
	const elementsScrollTop = useRef( 0 );

	const onTabChange = ( event: React.SyntheticEvent, tab: ElementsPanelTab ) => {
		if ( currentTab === 'elements' ) {
			elementsScrollTop.current = contentRef.current?.parentElement?.scrollTop ?? 0;
		}

		setCurrentTab( event, tab );
	};

	const onTabClick = ( event: React.SyntheticEvent, tab: ElementsPanelTab ) => {
		trackTabClicked( tab );
		onTabChange( event, tab );
	};

	const onTabChangeRef = useRef( onTabChange );
	onTabChangeRef.current = onTabChange;

	useEffect( () => {
		const handler = ( event: Event ) => {
			onTabChangeRef.current(
				event as unknown as React.SyntheticEvent,
				( event as CustomEvent< ElementsPanelTab > ).detail
			);
		};

		window.addEventListener( SET_TAB_EVENT, handler );

		return () => window.removeEventListener( SET_TAB_EVENT, handler );
	}, [] );

	useLayoutEffect( () => {
		const scrollContainer = contentRef.current?.parentElement;

		if ( currentTab === 'elements' && scrollContainer ) {
			scrollContainer.scrollTop = elementsScrollTop.current;
		}
	}, [ currentTab, contentRef ] );

	const onKeyDown = ( event: React.KeyboardEvent< HTMLElement > ) => {
		const current = ( event.target as HTMLElement ).closest< HTMLElement >( '[data-nav-item]' );

		if ( ! current ) {
			return;
		}

		const target = getNavigationTarget( {
			items: Array.from( event.currentTarget.querySelectorAll< HTMLElement >( '[data-nav-item]' ) ),
			current,
			key: event.key,
			columns: getGridColumnCount( current ),
			isRtl: getComputedStyle( current ).direction === 'rtl',
		} );

		if ( target ) {
			event.preventDefault();
			target.focus();
		}
	};

	return (
		<ErrorBoundary fallback={ <AtomicPanelFallback close={ close } /> }>
			<Panel>
				<PanelHeader sx={ HEADER_SX }>
					{ /* The sidebar chrome header already adds an 8px end padding; Figma wants 16px in total. */ }
					<Box
						sx={ {
							display: 'flex',
							alignItems: 'center',
							marginInlineStart: 'auto',
							paddingInlineStart: 1.5,
							paddingInlineEnd: isEditorExperienceEnabled() ? 1 : 2,
						} }
					>
						<ElementsPanelSwitcher value="atomic" { ...switcherProps } />
					</Box>
				</PanelHeader>
				<Tabs
					className={ ENTER_CLASS }
					value={ currentTab }
					onChange={ onTabClick }
					variant="fullWidth"
					aria-label={ __( 'Elements panel tabs', 'elementor' ) }
					sx={ TABS_SX }
				>
					<Tab
						label={ __( 'Elements', 'elementor' ) }
						data-guided-tour="elements-tab"
						{ ...getTabProps( 'elements' ) }
					/>
					<Tab
						label={ __( 'My Widgets', 'elementor' ) }
						data-guided-tour="my-widgets-tab"
						{ ...getTabProps( 'my-widgets' ) }
					/>
					{ injectedTabs.map( ( { id, label } ) => (
						<Tab key={ id } label={ label } { ...getTabProps( id ) } />
					) ) }
				</Tabs>
				<PanelBody
					className={ ENTER_CLASS }
					// The overlay scrollbar owns the scrolling when available, so the native one never flashes in.
					sx={ { ...PANEL_BODY_SX, overflowY: hasPerfectScrollbar() ? 'hidden' : 'auto' } }
					onKeyDown={ onKeyDown }
				>
					<div ref={ contentRef }>
						{ /* Not a TabPanel: it unmounts hidden children, which resets group state and shifts the layout on re-entry. */ }
						<Box ref={ elementsPanelRef } role="tabpanel" { ...getTabPanelProps( 'elements' ) }>
							<ElementsTab showPromotion={ currentTab === 'elements' } />
						</Box>
						<Box role="tabpanel" tabIndex={ 0 } { ...getTabPanelProps( 'my-widgets' ) }>
							<MyWidgetsTab />
						</Box>
						{ injectedTabs.map( ( { id, component: TabComponent } ) => (
							<Box key={ id } role="tabpanel" { ...getTabPanelProps( id ) }>
								{ currentTab === id && (
									<ErrorBoundary fallback={ <InjectedTabError /> }>
										<TabComponent />
									</ErrorBoundary>
								) }
							</Box>
						) ) }
					</div>
				</PanelBody>
				<PanelStickyPromotion />
			</Panel>
		</ErrorBoundary>
	);
}

function InjectedTabError() {
	return (
		<Typography variant="body2" color="text.secondary" sx={ { p: 2, textAlign: 'center' } }>
			{ __( 'This tab could not be loaded.', 'elementor' ) }
		</Typography>
	);
}
