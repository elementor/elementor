import { injectIntoComponentInstanceHeader, injectIntoComponentsTabHeader } from '@elementor/editor-components';
import { injectIntoDefaultStylesHeader } from '@elementor/editor-default-styles';
import { injectIntoClassSelectorActions, injectIntoCustomCssHeader } from '@elementor/editor-editing-panel';
import { injectIntoClassManagerHeader } from '@elementor/editor-global-classes';
import { injectIntoInteractionsHeader } from '@elementor/editor-interactions';
import { injectIntoSiteContentListItemActions } from '@elementor/editor-site-navigation';
import { injectIntoVariableFormHeader, injectIntoVariablesManagerHeader } from '@elementor/editor-variables';
import { controlActionsMenu } from '@elementor/menus';

import { AngieComponentInstanceHeaderAction } from '../components/angie-component-instance-header-action';
import { AngieComponentsTabHeaderAction } from '../components/angie-components-tab-header-action';
import { useAngieControlAction } from '../control-actions/use-angie-control-action';
import { AngieClassManagerHeaderAction } from '../css-classes/angie-class-manager-header-action';
import { AngieClassSelectorAction } from '../css-classes/angie-class-selector-action';
import { AngieDefaultStylesHeaderAction } from '../default-styles/angie-default-styles-header-action';
import { init } from '../init';
import { AngieInteractionsHeaderAction } from '../interactions/angie-interactions-header-action';
import { AngieSiteContentListItemAction } from '../site-content/angie-site-content-list-item-action';
import { AngieCustomCssHeaderAction } from '../style-section/angie-custom-css-header-action';
import { AngieVariableFormHeaderAction } from '../variables/angie-variable-form-header-action';
import { AngieVariablesManagerHeaderAction } from '../variables/angie-variables-manager-header-action';

jest.mock( '@elementor/editor-components', () => ( {
	injectIntoComponentInstanceHeader: jest.fn(),
	injectIntoComponentsTabHeader: jest.fn(),
} ) );

jest.mock( '@elementor/menus', () => ( {
	controlActionsMenu: { registerAction: jest.fn() },
} ) );

jest.mock( '@elementor/editor-default-styles', () => ( {
	injectIntoDefaultStylesHeader: jest.fn(),
} ) );

jest.mock( '@elementor/editor-editing-panel', () => ( {
	injectIntoClassSelectorActions: jest.fn(),
	injectIntoCustomCssHeader: jest.fn(),
} ) );

jest.mock( '@elementor/editor-global-classes', () => ( {
	injectIntoClassManagerHeader: jest.fn(),
} ) );

jest.mock( '@elementor/editor-interactions', () => ( {
	injectIntoInteractionsHeader: jest.fn(),
} ) );

jest.mock( '@elementor/editor-site-navigation', () => ( {
	injectIntoSiteContentListItemActions: jest.fn(),
} ) );

jest.mock( '@elementor/editor-variables', () => ( {
	injectIntoVariableFormHeader: jest.fn(),
	injectIntoVariablesManagerHeader: jest.fn(),
} ) );

jest.mock( '../v3/init-v3', () => ( {
	initV3: jest.fn(),
} ) );

import { initV3 } from '../v3/init-v3';

describe( 'init', () => {
	it( 'injects Angie actions into every entry point location', () => {
		// Act
		init();

		// Assert
		expect( initV3 ).toHaveBeenCalled();
		expect( controlActionsMenu.registerAction ).toHaveBeenCalledWith( {
			id: 'angie-control-action',
			priority: 10,
			useProps: useAngieControlAction,
		} );
		expect( injectIntoCustomCssHeader ).toHaveBeenCalledWith( {
			id: 'angie-custom-css-header-action',
			component: AngieCustomCssHeaderAction,
		} );
		expect( injectIntoClassSelectorActions ).toHaveBeenCalledWith( {
			id: 'angie-class-selector-action',
			component: AngieClassSelectorAction,
		} );
		expect( injectIntoClassManagerHeader ).toHaveBeenCalledWith( {
			id: 'angie-class-manager-header-action',
			component: AngieClassManagerHeaderAction,
		} );
		expect( injectIntoDefaultStylesHeader ).toHaveBeenCalledWith( {
			id: 'angie-default-styles-header-action',
			component: AngieDefaultStylesHeaderAction,
		} );
		expect( injectIntoInteractionsHeader ).toHaveBeenCalledWith( {
			id: 'angie-interactions-header-action',
			component: AngieInteractionsHeaderAction,
		} );
		expect( injectIntoVariableFormHeader ).toHaveBeenCalledWith( {
			id: 'angie-variable-form-header-action',
			component: AngieVariableFormHeaderAction,
		} );
		expect( injectIntoVariablesManagerHeader ).toHaveBeenCalledWith( {
			id: 'angie-variables-manager-header-action',
			component: AngieVariablesManagerHeaderAction,
		} );
		expect( injectIntoComponentInstanceHeader ).toHaveBeenCalledWith( {
			id: 'angie-component-instance-header-action',
			component: AngieComponentInstanceHeaderAction,
		} );
		expect( injectIntoComponentsTabHeader ).toHaveBeenCalledWith( {
			id: 'angie-components-tab-header-action',
			component: AngieComponentsTabHeaderAction,
		} );
		expect( injectIntoSiteContentListItemActions ).toHaveBeenCalledWith( {
			id: 'angie-site-content-list-item-action',
			component: AngieSiteContentListItemAction,
		} );
	} );
} );
