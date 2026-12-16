import { injectIntoComponentInstanceHeader, injectIntoComponentsTabHeader } from '@elementor/editor-components';
import { injectIntoDefaultStylesHeader } from '@elementor/editor-default-styles';
import { injectIntoClassSelectorActions, injectIntoCustomCssHeader } from '@elementor/editor-editing-panel';
import { injectIntoClassManagerHeader } from '@elementor/editor-global-classes';
import { injectIntoInteractionsHeader } from '@elementor/editor-interactions';
import { injectIntoSiteContentListItemActions } from '@elementor/editor-site-navigation';
import { injectIntoVariableFormHeader, injectIntoVariablesManagerHeader } from '@elementor/editor-variables';
import { controlActionsMenu } from '@elementor/menus';

import { AngieComponentInstanceHeaderAction } from './components/angie-component-instance-header-action';
import { AngieComponentsTabHeaderAction } from './components/angie-components-tab-header-action';
import { useAngieControlAction } from './control-actions/use-angie-control-action';
import { AngieClassManagerHeaderAction } from './css-classes/angie-class-manager-header-action';
import { AngieClassSelectorAction } from './css-classes/angie-class-selector-action';
import { AngieDefaultStylesHeaderAction } from './default-styles/angie-default-styles-header-action';
import { AngieInteractionsHeaderAction } from './interactions/angie-interactions-header-action';
import { AngieSiteContentListItemAction } from './site-content/angie-site-content-list-item-action';
import { AngieCustomCssHeaderAction } from './style-section/angie-custom-css-header-action';
import { initV3 } from './v3/init-v3';
import { AngieVariableFormHeaderAction } from './variables/angie-variable-form-header-action';
import { AngieVariablesManagerHeaderAction } from './variables/angie-variables-manager-header-action';

export function init(): void {
	initV3();

	// In the floating action bar of text and image controls, before dynamic tags (priority 20).
	controlActionsMenu.registerAction( {
		id: 'angie-control-action',
		priority: 10,
		useProps: useAngieControlAction,
	} );

	injectIntoCustomCssHeader( {
		id: 'angie-custom-css-header-action',
		component: AngieCustomCssHeaderAction,
	} );

	injectIntoClassSelectorActions( {
		id: 'angie-class-selector-action',
		component: AngieClassSelectorAction,
	} );

	injectIntoClassManagerHeader( {
		id: 'angie-class-manager-header-action',
		component: AngieClassManagerHeaderAction,
	} );

	injectIntoDefaultStylesHeader( {
		id: 'angie-default-styles-header-action',
		component: AngieDefaultStylesHeaderAction,
	} );

	injectIntoInteractionsHeader( {
		id: 'angie-interactions-header-action',
		component: AngieInteractionsHeaderAction,
	} );

	injectIntoVariableFormHeader( {
		id: 'angie-variable-form-header-action',
		component: AngieVariableFormHeaderAction,
	} );

	injectIntoVariablesManagerHeader( {
		id: 'angie-variables-manager-header-action',
		component: AngieVariablesManagerHeaderAction,
	} );

	injectIntoComponentInstanceHeader( {
		id: 'angie-component-instance-header-action',
		component: AngieComponentInstanceHeaderAction,
	} );

	injectIntoComponentsTabHeader( {
		id: 'angie-components-tab-header-action',
		component: AngieComponentsTabHeaderAction,
	} );

	injectIntoSiteContentListItemActions( {
		id: 'angie-site-content-list-item-action',
		component: AngieSiteContentListItemAction,
	} );
}
