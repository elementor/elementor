import {
	type CompositeWidgetPreset,
	type CompositeWidgetQuickEdit,
	type CompositeWidgetStyleSection,
} from '../../types';
import { type PresetsState } from '../appearance/use-presets-state';
import { type QuickEditTargets, type QuickEditTargetsByField } from '../use-quick-edit-targets';
import { getVisibleStyleSections } from '../visible-style-sections';

const PRESET = { id: 'color', label: 'Color', options: [] } as unknown as CompositeWidgetPreset;
const QUICK_EDIT: CompositeWidgetQuickEdit = { label: 'Gap', style_prop: 'gap', targets: [ 'root' ] };
const TARGETS = {} as QuickEditTargets;
const PRESET_STATE = { activeOptionId: 'light', isOverridden: false };

describe( 'getVisibleStyleSections', () => {
	it( 'should drop a preset that has no state', () => {
		// Arrange
		const sections: CompositeWidgetStyleSection[] = [ { section: 'Colors', fields: [ PRESET ] } ];

		// Act
		const result = getVisibleStyleSections( sections, {}, new Map() );

		// Assert
		expect( result ).toEqual( [] );
	} );

	it( 'should drop a quick edit that has no resolved targets', () => {
		// Arrange
		const sections: CompositeWidgetStyleSection[] = [ { section: 'Layout', fields: [ QUICK_EDIT ] } ];
		const targets: QuickEditTargetsByField = new Map( [ [ QUICK_EDIT, null ] ] );

		// Act
		const result = getVisibleStyleSections( sections, {}, targets );

		// Assert
		expect( result ).toEqual( [] );
	} );

	it( 'should keep visible fields and sections in their original order, dropping empty sections', () => {
		// Arrange
		const presetsState: PresetsState = { [ PRESET.id ]: PRESET_STATE };
		const targets: QuickEditTargetsByField = new Map( [ [ QUICK_EDIT, TARGETS ] ] );
		const sections: CompositeWidgetStyleSection[] = [
			{ section: 'Colors', fields: [ PRESET ] },
			{ section: 'Empty', fields: [ { ...QUICK_EDIT, style_prop: 'padding' } ] },
			{ section: 'Layout', fields: [ QUICK_EDIT ] },
		];

		// Act
		const result = getVisibleStyleSections( sections, presetsState, targets );

		// Assert
		expect( result.map( ( { section } ) => section ) ).toEqual( [ 'Colors', 'Layout' ] );
	} );
} );
