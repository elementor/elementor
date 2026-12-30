import { Fragment, useId } from 'react';
import * as React from 'react';
import { useHasContentOnlyAccess } from '@elementor/editor-current-user';
import { type Element, type ElementType, getWidgetsCache } from '@elementor/editor-elements';
import { createReplaceableLocation } from '@elementor/locations';
import { Divider, Stack, Tab, TabPanel, Tabs } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { useElement } from '../contexts/element-context';
import { ScrollProvider } from '../contexts/scroll-context';
import { resolveGeneralTabHidden } from '../general-tab-hidden-resolver';
import { useDefaultPanelSettings } from '../hooks/use-default-panel-settings';
import { useStateByElement } from '../hooks/use-state-by-element';
import { ContentOnlyInfotip } from './content-only-infotip';
import { InteractionsTab } from './interactions-tab';
import { SettingsTab } from './settings-tab';
import { stickyHeaderStyles, StyleTab } from './style-tab';

type TabValue = 'settings' | 'style' | 'interactions';

const CONTENT_ONLY_TAB: TabValue = 'settings';

const DESIGN_TABS: TabValue[] = [ 'style', 'interactions' ];

type TabSlotProps = {
	element: Element;
	elementType: ElementType;
};

export const { Slot: SettingsTabSlot, inject: injectIntoSettingsTab } = createReplaceableLocation< TabSlotProps >();

export const { Slot: StyleTabContentSlot, inject: injectIntoStyleTabContent } =
	createReplaceableLocation< TabSlotProps >();

export const { Slot: InteractionsTabSlot, inject: injectIntoInteractionsTab } =
	createReplaceableLocation< TabSlotProps >();

export const EditingPanelTabs = () => {
	const { element } = useElement();

	return (
		// When switching between elements, the local states should be reset. We are using key to rerender the tabs.
		// Reference: https://react.dev/learn/preserving-and-resetting-state#resetting-a-form-with-a-key
		<Fragment key={ element.id }>
			<PanelTabContent />
		</Fragment>
	);
};

const PanelTabContent = () => {
	const { element, elementType } = useElement();
	const editorDefaults = useDefaultPanelSettings();
	const defaultComponentTab = editorDefaults.defaultTab as TabValue;
	const elementMeta = getWidgetsCache()?.[ element.type ]?.meta;
	const isPromotedElement = !! elementMeta?.is_pro_promotion;
	const hasDesignTabs = ! elementMeta?.hide_design_tabs;
	const hasContentOnlyAccess = useHasContentOnlyAccess();

	// A promoted element has no General tab, and its Style tab only renders an upsell, so restricting it would leave the panel empty.
	const areDesignTabsRestricted = hasContentOnlyAccess && ! isPromotedElement;

	// Content-only users keep General, since it's the only tab they can open.
	const isGeneralTabHidden = isPromotedElement || ( ! hasContentOnlyAccess && resolveGeneralTabHidden( element ) );

	const [ storedTab, setCurrentTab ] = useStateByElement< TabValue >( 'tab', defaultComponentTab );
	const currentTab = resolveCurrentTab( { storedTab, isGeneralTabHidden, areDesignTabsRestricted, hasDesignTabs } );
	const tabsId = useId();

	// Controlled by the stored tab, so a tab set from outside the panel (see `focusElementPanel`) shows at once.
	const getTabProps = ( tab: TabValue ) => ( {
		id: `tab-${ tabsId }-${ tab }`,
		'aria-controls': `tabpanel-${ tabsId }-${ tab }`,
		value: tab,
	} );

	const getTabPanelProps = ( tab: TabValue ) => ( {
		id: `tabpanel-${ tabsId }-${ tab }`,
		'aria-labelledby': `tab-${ tabsId }-${ tab }`,
		hidden: currentTab !== tab,
	} );

	const getDesignTabProps = ( tab: TabValue ) => ( {
		...getTabProps( tab ),
		disabled: areDesignTabsRestricted,
		sx: areDesignTabsRestricted ? { pointerEvents: 'auto' } : undefined,
	} );

	const withRestrictionInfotip = ( label: string ) =>
		areDesignTabsRestricted ? <ContentOnlyInfotip>{ label }</ContentOnlyInfotip> : label;

	return (
		<ScrollProvider>
			<Stack direction="column" sx={ { width: '100%' } }>
				<Stack sx={ { ...stickyHeaderStyles, top: 0 } }>
					<Tabs
						variant="fullWidth"
						size="small"
						sx={ { mt: 0.5 } }
						value={ currentTab }
						onChange={ ( _: unknown, newValue: TabValue ) => {
							if ( areDesignTabsRestricted && DESIGN_TABS.includes( newValue ) ) {
								return;
							}

							setCurrentTab( newValue );
						} }
					>
						{ ! isGeneralTabHidden && (
							<Tab label={ __( 'General', 'elementor' ) } { ...getTabProps( 'settings' ) } />
						) }
						{ hasDesignTabs && (
							<Tab
								label={ withRestrictionInfotip( __( 'Style', 'elementor' ) ) }
								{ ...getDesignTabProps( 'style' ) }
							/>
						) }
						{ hasDesignTabs && (
							<Tab
								label={ withRestrictionInfotip( __( 'Interactions', 'elementor' ) ) }
								{ ...getDesignTabProps( 'interactions' ) }
							/>
						) }
					</Tabs>
					<Divider />
				</Stack>
				{ ! isGeneralTabHidden && (
					<TabPanel { ...getTabPanelProps( 'settings' ) } disablePadding>
						<SettingsTabSlot element={ element } elementType={ elementType }>
							<SettingsTab />
						</SettingsTabSlot>
					</TabPanel>
				) }
				{ hasDesignTabs && ! areDesignTabsRestricted && (
					<>
						<TabPanel { ...getTabPanelProps( 'style' ) } disablePadding>
							<StyleTabContentSlot element={ element } elementType={ elementType }>
								<StyleTab />
							</StyleTabContentSlot>
						</TabPanel>
						<TabPanel { ...getTabPanelProps( 'interactions' ) } disablePadding>
							<InteractionsTabSlot element={ element } elementType={ elementType }>
								<InteractionsTab />
							</InteractionsTabSlot>
						</TabPanel>
					</>
				) }
			</Stack>
		</ScrollProvider>
	);
};

const resolveCurrentTab = ( {
	storedTab,
	isGeneralTabHidden,
	areDesignTabsRestricted,
	hasDesignTabs,
}: {
	storedTab: TabValue;
	isGeneralTabHidden: boolean;
	areDesignTabsRestricted: boolean;
	hasDesignTabs: boolean;
} ): TabValue => {
	if ( ( areDesignTabsRestricted || ! hasDesignTabs ) && DESIGN_TABS.includes( storedTab ) ) {
		return CONTENT_ONLY_TAB;
	}

	if ( isGeneralTabHidden && storedTab === 'settings' ) {
		return 'style';
	}

	return storedTab;
};
