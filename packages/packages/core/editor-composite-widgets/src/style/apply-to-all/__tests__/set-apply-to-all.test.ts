import { mockHistoryManager } from 'test-utils';

import {
	cleanupRepeaterFixture,
	REPEATER_WIDGET_ID,
	type RepeaterFixture,
	setupRepeaterFixture,
} from '../../../general/__tests__/repeater-fixture';
import { setApplyToAll } from '../set-apply-to-all';

jest.mock( '@elementor/editor-v1-adapters', () => ( {
	...jest.requireActual( '@elementor/editor-v1-adapters' ),
	__privateRunCommandSync: jest.fn(),
} ) );

jest.mock( '@elementor/editor-elements', () => ( {
	...jest.requireActual( '@elementor/editor-elements' ),
	getElementLabel: () => 'SVG',
} ) );

const PRESETS = { size: 'large' };

describe( 'setApplyToAll', () => {
	const historyMock = mockHistoryManager();
	let fixture: RepeaterFixture;

	const setValues = ( values: Record< string, unknown > ) =>
		fixture.root.model.set( 'widget', { id: REPEATER_WIDGET_ID, version: 1, values } );
	const getValues = () => fixture.root.model.get( 'widget' )?.values;

	beforeEach( () => {
		fixture = setupRepeaterFixture();
		historyMock.beforeEach();
		setValues( { presets: PRESETS } );
	} );

	afterEach( () => {
		historyMock.afterEach();
		cleanupRepeaterFixture();
	} );

	it( 'should store a switched off part next to the other values, and undo it', () => {
		// Arrange.
		const elementId = fixture.icons[ 0 ].id;

		// Act.
		setApplyToAll( { rootId: fixture.root.id, elementId, isOn: false } );

		// Assert.
		expect( getValues() ).toEqual( { presets: PRESETS, apply_to_all_off: [ elementId ] } );

		// Act.
		historyMock.instance.undo();

		// Assert.
		expect( getValues() ).toEqual( { presets: PRESETS } );
	} );

	it( 'should remove the list when its last part is switched on', () => {
		// Arrange.
		const elementId = fixture.icons[ 0 ].id;
		setValues( { presets: PRESETS, apply_to_all_off: [ elementId ] } );

		// Act.
		setApplyToAll( { rootId: fixture.root.id, elementId, isOn: true } );

		// Assert.
		expect( getValues() ).toEqual( { presets: PRESETS } );
	} );

	it( 'should drop the ids of deleted elements', () => {
		// Arrange.
		setValues( { apply_to_all_off: [ 'deleted', fixture.icons[ 1 ].id ] } );

		// Act.
		setApplyToAll( { rootId: fixture.root.id, elementId: fixture.icons[ 0 ].id, isOn: false } );

		// Assert.
		expect( getValues() ).toEqual( { apply_to_all_off: [ fixture.icons[ 1 ].id, fixture.icons[ 0 ].id ] } );
	} );
} );
