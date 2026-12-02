import * as React from 'react';
import { useLayoutEffect, useRef } from 'react';
import { Panel, PanelBody, PanelHeader, PanelHeaderTitle, PanelStickyPromotion } from '@elementor/editor-panels';
import { isSidebarEnabled } from '@elementor/editor-sidebar';
import { Box, ErrorBoundary, Tab, TabPanel, Tabs, useTabs } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { TILES_PER_ROW } from '../consts';
import { getNavigationTarget } from '../utils/get-navigation-target';
import { AtomicPanelFallback } from './atomic-panel-fallback';
import { ElementsPanelSwitcher, type ElementsPanelSwitcherProps } from './elements-panel-switcher';
import { ElementsTab } from './elements-tab';
import { MyWidgetsTab } from './my-widgets/my-widgets-tab';

type PanelTab = 'elements' | 'my-widgets';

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

export function AtomicElementsPanel( props: Omit< ElementsPanelSwitcherProps, 'value' > ) {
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
		<ErrorBoundary fallback={ <AtomicPanelFallback close={ props.close } /> }>
			<Panel>
				<PanelHeader sx={ HEADER_SX }>
					<PanelHeaderTitle sx={ TITLE_SX }>{ __( 'Add', 'elementor' ) }</PanelHeaderTitle>
					{ /* The sidebar chrome header already adds an 8px end padding; Figma wants 16px in total. */ }
					<Box
						sx={ {
							display: 'flex',
							alignItems: 'center',
							paddingInlineStart: 1.5,
							paddingInlineEnd: isSidebarEnabled() ? 1 : 2,
						} }
					>
						<ElementsPanelSwitcher value="atomic" { ...props } />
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
					<Tab label={ __( 'My Widgets', 'elementor' ) } { ...getTabProps( 'my-widgets' ) } />
				</Tabs>
				<PanelBody sx={ PANEL_BODY_SX } onKeyDown={ onKeyDown }>
					{ /* Not a TabPanel: it unmounts hidden children, and Elements must keep its group state. */ }
					<Box ref={ elementsPanelRef } role="tabpanel" { ...getTabPanelProps( 'elements' ) }>
						<ElementsTab />
					</Box>
					<TabPanel { ...getTabPanelProps( 'my-widgets' ) } disablePadding tabIndex={ 0 }>
						<MyWidgetsTab />
					</TabPanel>
				</PanelBody>
				<PanelStickyPromotion />
			</Panel>
		</ErrorBoundary>
	);
}
