jest.mock( '../../is-angie-entry-points-enabled', () => ( {
	shouldShowAngieEntryPoints: jest.fn( () => true ),
} ) );

jest.mock( '../create-angie-layout-behavior', () => ( {
	getAngieAddSectionLayoutBehaviorClass: jest.fn( () => function AngieAddSectionBehavior() {} ),
} ) );

import { shouldShowAngieEntryPoints } from '../../is-angie-entry-points-enabled';
import { applyAngieAddSectionBehavior } from '../apply-angie-layout-entry-points';
import { getAngieAddSectionLayoutBehaviorClass } from '../create-angie-layout-behavior';

describe( 'applyAngieLayoutEntryPoints', () => {
	beforeEach( () => {
		jest.clearAllMocks();
		jest.mocked( shouldShowAngieEntryPoints ).mockReturnValue( true );
		window.elementor = {
			documents: {
				getCurrent: () => ( { config: { type: 'page' } } ),
			},
		} as unknown as Window[ 'elementor' ];
	} );

	it( 'creates add-section ai behavior when legacy did not register one', () => {
		// Arrange
		const behaviors = {};

		// Act
		const result = applyAngieAddSectionBehavior( behaviors );

		// Assert
		expect( result.ai ).toMatchObject( {
			context: { documentType: 'page' },
			layoutContext: { mode: 'new-layout', documentType: 'page' },
		} );
		expect( getAngieAddSectionLayoutBehaviorClass ).toHaveBeenCalled();
		expect( ( result.ai as { behaviorClass: unknown } ).behaviorClass ).toEqual( expect.any( Function ) );
	} );

	it( 'replaces existing add-section ai behavior when entry points are enabled', () => {
		// Arrange
		function LegacyBehavior() {}
		const behaviors = {
			ai: { behaviorClass: LegacyBehavior, context: { documentType: 'page' } },
		};

		// Act
		const result = applyAngieAddSectionBehavior( behaviors );

		// Assert
		expect( ( result.ai as { behaviorClass: unknown } ).behaviorClass ).not.toBe( LegacyBehavior );
	} );

	it( 'skips add-section when entry points are disabled', () => {
		// Arrange
		jest.mocked( shouldShowAngieEntryPoints ).mockReturnValue( false );
		const behaviors = {};

		// Act
		const result = applyAngieAddSectionBehavior( behaviors );

		// Assert
		expect( result.ai ).toBeUndefined();
	} );
} );
