import * as React from 'react';
import { useLayoutEffect, useRef } from 'react';
import { Panel, PanelBody, PanelHeader, PanelHeaderTitle, PanelStickyPromotion } from '@elementor/editor-panels';
import { Box, ErrorBoundary, Tab, TabPanel, Tabs, useTabs } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { TILES_PER_ROW } from '../consts';
import { MyLibraryTab } from '../my-library/my-library-tab';
import { getNavigationTarget } from '../utils/get-navigation-target';
import { AtomicPanelFallback } from './atomic-panel-fallback';
import { ElementsPanelSwitcher, type ElementsPanelSwitcherProps } from './elements-panel-switcher';
import { ElementsTab } from './elements-tab';

type PanelTab = 'elements' | 'my-library';

const HEADER_SX = {
	justifyContent: 'space-between',
	boxSizing: 'border-box',
	height: 48,
	gap: 0,
	flexShrink: 0,
	borderBottom: 1,
	borderColor: 'divider',
};

const TITLE_SX = {
	flex: 1,
	textAlign: 'center',
	'&.MuiTypography-root': { fontSize: 15, fontWeight: 700, lineHeight: '15px' },
};

const TABS_SX = {
	flexShrink: 0,
	minHeight: 36,
	borderBottom: 1,
	borderColor: 'divider',
	'& .MuiTabs-indicator': { height: 3, backgroundColor: 'text.primary' },
	'& .MuiTab-root.MuiTab-root': {
		minHeight: 35,
		py: 0,
		fontSize: 12,
		fontWeight: 400,
		letterSpacing: 'normal',
		textTransform: 'none',
		color: 'text.secondary',
		'&.Mui-selected': { color: 'text.primary' },
	},
};

const PANEL_BODY_SX = { overflowY: 'auto', height: 'auto', flex: 1, minHeight: 0 };

type AtomicElementsPanelProps = Omit< ElementsPanelSwitcherProps, 'value' > & {
	close: () => Promise< void >;
};

export function AtomicElementsPanel( { close, ...switcherProps }: AtomicElementsPanelProps ) {
	const { getTabsProps, getTabProps, getTabPanelProps } = useTabs< PanelTab >( 'elements' );
	const { value: currentTab, onChange: setCurrentTab } = getTabsProps();
	const elementsPanelRef = useRef< HTMLDivElement >( null );
	const elementsScrollTop = useRef( 0 );

	const onTabChange = ( event: React.SyntheticEvent, tab: PanelTab ) => {
		if ( currentTab === 'elements' ) {
			elementsScrollTop.current = elementsPanelRef.current?.parentElement?.scrollTop ?? 0;
		}

		setCurrentTab( event, tab );
	};

	useLayoutEffect( () => {
		const scrollContainer = elementsPanelRef.current?.parentElement;

		if ( currentTab === 'elements' && scrollContainer ) {
			scrollContainer.scrollTop = elementsScrollTop.current;
		}
	}, [ currentTab ] );

	const onKeyDown = ( event: React.KeyboardEvent< HTMLElement > ) => {
		const current = ( event.target as HTMLElement ).closest< HTMLElement >( '[data-nav-item]' );

		if ( ! current ) {
			return;
		}

		const target = getNavigationTarget( {
			items: Array.from( event.currentTarget.querySelectorAll< HTMLElement >( '[data-nav-item]' ) ),
			current,
			key: event.key,
			columns: TILES_PER_ROW,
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
					<PanelHeaderTitle sx={ TITLE_SX }>{ __( 'Add', 'elementor' ) }</PanelHeaderTitle>
					<Box sx={ { display: 'flex', alignItems: 'center', px: 1.5 } }>
						<ElementsPanelSwitcher value="atomic" { ...switcherProps } />
					</Box>
				</PanelHeader>
				<Tabs
					value={ currentTab }
					onChange={ onTabChange }
					variant="fullWidth"
					aria-label={ __( 'Elements panel tabs', 'elementor' ) }
					sx={ TABS_SX }
				>
					<Tab label={ __( 'Elements', 'elementor' ) } { ...getTabProps( 'elements' ) } />
					<Tab label={ __( 'My Widgets', 'elementor' ) } { ...getTabProps( 'my-library' ) } />
				</Tabs>
				<PanelBody sx={ PANEL_BODY_SX } onKeyDown={ onKeyDown }>
					{ /* Not a TabPanel: it unmounts hidden children, and Elements must keep its group state. */ }
					<Box ref={ elementsPanelRef } role="tabpanel" { ...getTabPanelProps( 'elements' ) }>
						<ElementsTab />
					</Box>
					<TabPanel { ...getTabPanelProps( 'my-library' ) } disablePadding tabIndex={ 0 }>
						<MyLibraryTab />
					</TabPanel>
				</PanelBody>
				<PanelStickyPromotion />
			</Panel>
		</ErrorBoundary>
	);
}
