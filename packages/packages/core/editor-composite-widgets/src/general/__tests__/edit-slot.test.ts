import { selectElement } from '@elementor/editor-elements';
import { __privateRunCommand as runCommand } from '@elementor/editor-v1-adapters';

import {
	cleanupClosedStructureFixture,
	type ClosedStructureFixture,
	setupClosedStructureFixture,
} from '../../closed-structure/__tests__/closed-structure-fixture';
import { editSlot } from '../edit-slot';

jest.mock( '@elementor/editor-elements', () => ( {
	...jest.requireActual( '@elementor/editor-elements' ),
	selectElement: jest.fn(),
} ) );

jest.mock( '@elementor/editor-v1-adapters', () => ( {
	...jest.requireActual( '@elementor/editor-v1-adapters' ),
	__privateRunCommand: jest.fn(),
} ) );

const SCROLL_DELAY_MS = 200;

describe( 'editSlot', () => {
	let fixture: ClosedStructureFixture;

	beforeEach( () => {
		fixture = setupClosedStructureFixture();
		jest.clearAllMocks();
	} );

	afterEach( () => {
		cleanupClosedStructureFixture();
	} );

	it( 'should open Structure, select the slot and scroll the canvas to it', () => {
		// Arrange.
		const domElement = { get: () => document.createElement( 'div' ) };
		const scrollToView = jest.fn();

		fixture.slot.view = { getDomElement: () => domElement } as never;
		Object.assign( ( window as unknown as { elementor: object } ).elementor, { helpers: { scrollToView } } );

		// Act.
		editSlot( fixture.slot.id );

		// Assert.
		expect( runCommand ).toHaveBeenCalledWith( 'navigator/open' );
		expect( selectElement ).toHaveBeenCalledWith( fixture.slot.id );
		expect( scrollToView ).toHaveBeenCalledWith( domElement, SCROLL_DELAY_MS );
	} );
} );
