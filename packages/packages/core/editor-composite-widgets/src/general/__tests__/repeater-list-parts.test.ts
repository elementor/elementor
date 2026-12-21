import { setCompositeWidgetDefinitions } from '../../__tests__/set-composite-widget-definitions';
import { type CompositeWidgetTemplateNode } from '../../types';
import { getDisabledListLevelRemovableParts, omitPartsFromElementTree } from '../repeater-list-parts';
import {
	cleanupRepeaterFixture,
	FEATURES_REPEATER,
	removePartFromItems,
	REPEATER_DEFINITION,
	REPEATER_WIDGET_ID,
	setupRepeaterFixture,
} from './repeater-fixture';

describe( 'repeater list parts', () => {
	afterEach( () => {
		cleanupRepeaterFixture();
		sessionStorage.clear();
	} );

	it( 'should report list-level removable parts that are disabled on the widget', () => {
		// Arrange
		const repeater = {
			...FEATURES_REPEATER,
			list_fields: [ { label: 'List icon', target: { part: 'feature_icon', prop: 'svg' }, removable: true } ],
		};

		setCompositeWidgetDefinitions( {
			[ REPEATER_WIDGET_ID ]: { ...REPEATER_DEFINITION, general: [ repeater ] },
		} );
		const fixture = setupRepeaterFixture();
		removePartFromItems( fixture, 'feature_icon' );

		// Act
		const disabled = getDisabledListLevelRemovableParts( fixture.root.id, repeater );

		// Assert
		expect( disabled ).toEqual( [ 'feature_icon' ] );
	} );

	it( 'should remove disabled parts from an element tree before insert', () => {
		// Arrange
		const node: CompositeWidgetTemplateNode = {
			elType: 'e-flexbox',
			part: 'feature',
			elements: [
				{ elType: 'widget', widgetType: 'e-svg', part: 'feature_icon' },
				{ elType: 'widget', widgetType: 'e-paragraph', part: 'feature_text' },
			],
		};

		// Act
		const result = omitPartsFromElementTree( node, new Set( [ 'feature_icon' ] ) );

		// Assert
		expect( result.elements?.map( ( child ) => child.part ) ).toEqual( [ 'feature_text' ] );
	} );
} );
