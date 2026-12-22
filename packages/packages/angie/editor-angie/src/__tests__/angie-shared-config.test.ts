import { SHARED_ANGIE_INSTANCE_ID } from '@elementor/editor-angie-sdk';

// The admin Angie config lives under `modules/`, not a workspace package, so the packages eslint
// config has no package alias for it, and the packages jest config has no `elementor/modules`
// mapper. The relative path is the only way to reach it from a suite that can also import the TS
// editor source.
/* eslint-disable import/no-relative-packages */
import {
	getSharedAngieWidgetConfig as getAdminSharedAngieWidgetConfig,
	SHARED_ANGIE_INSTANCE_ID as ADMIN_SHARED_ANGIE_INSTANCE_ID,
} from '../../../../../../modules/ai/assets/js/admin/abilities-reader/shared-admin-angie-sdk';
/* eslint-enable import/no-relative-packages */
import { getSharedAngieWidgetConfig } from '../shared-widget-config';

describe( 'shared Angie config across wp-admin and the editor', () => {
	it( 'uses the same shared instance id so both surfaces join one chat session', () => {
		expect( ADMIN_SHARED_ANGIE_INSTANCE_ID ).toBe( SHARED_ANGIE_INSTANCE_ID );
		expect( SHARED_ANGIE_INSTANCE_ID ).toBe( 'elementor-ai-sidebar' );
	} );

	it( 'boots the same widget chrome from both surfaces so the shared session looks identical', () => {
		expect( getAdminSharedAngieWidgetConfig( false ) ).toEqual( getSharedAngieWidgetConfig( false ) );
		expect( getAdminSharedAngieWidgetConfig( true ) ).toEqual( getSharedAngieWidgetConfig( true ) );
	} );

	it( 'gates the user profile menu on debug mode in both surfaces', () => {
		expect( getAdminSharedAngieWidgetConfig( true ).userProfileMenu ).toEqual( { enabled: true } );
		expect( getSharedAngieWidgetConfig( true ).userProfileMenu ).toEqual( { enabled: true } );
		expect( getAdminSharedAngieWidgetConfig( false ).userProfileMenu ).toEqual( { enabled: false } );
		expect( getSharedAngieWidgetConfig( false ).userProfileMenu ).toEqual( { enabled: false } );
	} );

	it( 'white-labels the widget brand name to AI in both surfaces', () => {
		expect( getAdminSharedAngieWidgetConfig( false ).brandName ).toBe( 'AI' );
		expect( getSharedAngieWidgetConfig( false ).brandName ).toBe( 'AI' );
	} );
} );
