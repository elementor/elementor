import { act, createElement } from 'react';
import { mockHistoryManager } from 'test-utils';
import { useGetStylesRepositoryCreateAction } from '@elementor/editor-styles-repository';
import { renderHook } from '@testing-library/react';

import { doApplyClasses, doGetAppliedClasses, doUnapplyClass } from '../../../apply-unapply-actions';
import { useClassesProp } from '../../../contexts/classes-prop-context';
import { useElement } from '../../../contexts/element-context';
import { LinkedElementsProvider } from '../../../contexts/linked-elements-context';
import { useStyle } from '../../../contexts/style-context';
import { getElementClassesProp } from '../../../utils/element-local-style';
import { useCreateAndApplyClass, useUndoableApplyClass, useUndoableUnapplyClass } from '../use-apply-and-unapply-class';

jest.mock( '../../../apply-unapply-actions' );
jest.mock( '../../../contexts/classes-prop-context' );
jest.mock( '../../../contexts/element-context' );
jest.mock( '../../../contexts/style-context' );
jest.mock( '../../../utils/element-local-style' );
jest.mock( '@elementor/editor-elements', () => ( {
	...jest.requireActual( '@elementor/editor-elements' ),
	getElementLabel: () => 'Icon',
} ) );
jest.mock( '@elementor/editor-styles-repository', () => ( {
	...jest.requireActual( '@elementor/editor-styles-repository' ),
	useGetStylesRepositoryCreateAction: jest.fn(),
} ) );

const CLASS = { classId: 'g-class', classLabel: 'Class' };

describe( 'class actions with linked elements', () => {
	const historyMock = mockHistoryManager();
	let applied: Record< string, string[] >;

	const renderLinked = < T >( useHook: () => T ) =>
		renderHook( useHook, {
			wrapper: ( { children } ) =>
				createElement( LinkedElementsProvider, { elementIds: [ 'linked-a', 'linked-b' ] }, children ),
		} ).result;

	beforeEach( () => {
		historyMock.beforeEach();

		jest.mocked( useElement ).mockReturnValue( { element: { id: 'selected', type: 'e-svg' } } as never );
		jest.mocked( useStyle ).mockReturnValue( { id: null, setId: jest.fn() } as never );
		jest.mocked( useClassesProp ).mockReturnValue( 'classes' );
		jest.mocked( getElementClassesProp ).mockReturnValue( 'classes' );
		jest.mocked( doGetAppliedClasses ).mockImplementation( ( id ) => applied[ id ] );
		jest.mocked( doApplyClasses ).mockImplementation( ( id, classIds ) => {
			applied[ id ] = classIds;
		} );
		jest.mocked( doUnapplyClass ).mockImplementation( ( id, classId ) => {
			const hadClass = applied[ id ].includes( classId );
			applied[ id ] = applied[ id ].filter( ( appliedId ) => appliedId !== classId );

			return hadClass;
		} );
	} );

	afterEach( () => {
		historyMock.afterEach();
	} );

	it( 'should apply a class to the linked elements and leave those that already had it on undo', () => {
		// Arrange.
		applied = { selected: [], 'linked-a': [ 'own' ], 'linked-b': [ 'g-class' ] };
		const { current: apply } = renderLinked( useUndoableApplyClass );

		// Act.
		act( () => void apply( CLASS ) );

		// Assert.
		expect( applied ).toEqual( {
			selected: [ 'g-class' ],
			'linked-a': [ 'own', 'g-class' ],
			'linked-b': [ 'g-class' ],
		} );

		// Act.
		act( () => historyMock.instance.undo() );

		// Assert.
		expect( applied ).toEqual( { selected: [], 'linked-a': [ 'own' ], 'linked-b': [ 'g-class' ] } );
	} );

	it( 'should remove a class from the linked elements and return it only to those that had it on undo', () => {
		// Arrange.
		applied = { selected: [ 'g-class' ], 'linked-a': [ 'g-class' ], 'linked-b': [] };
		const { current: unapply } = renderLinked( useUndoableUnapplyClass );

		// Act.
		act( () => void unapply( CLASS ) );

		// Assert.
		expect( applied ).toEqual( { selected: [], 'linked-a': [], 'linked-b': [] } );

		// Act.
		act( () => historyMock.instance.undo() );

		// Assert.
		expect( applied ).toEqual( { selected: [ 'g-class' ], 'linked-a': [ 'g-class' ], 'linked-b': [] } );
	} );

	it( 'should apply a created class to the linked elements, through undo and redo', () => {
		// Arrange.
		applied = { selected: [], 'linked-a': [], 'linked-b': [] };
		const provider = { actions: { delete: jest.fn() } };
		jest.mocked( useGetStylesRepositoryCreateAction ).mockReturnValue( [ provider, () => 'g-new' ] as never );
		const {
			current: [ , createAndApply ],
		} = renderLinked( useCreateAndApplyClass );
		const withClass = { selected: [ 'g-new' ], 'linked-a': [ 'g-new' ], 'linked-b': [ 'g-new' ] };

		// Act & Assert.
		act( () => void createAndApply?.( { classLabel: 'New' } ) );
		expect( applied ).toEqual( withClass );

		act( () => historyMock.instance.undo() );
		expect( applied ).toEqual( { selected: [], 'linked-a': [], 'linked-b': [] } );

		act( () => historyMock.instance.redo() );
		expect( applied ).toEqual( withClass );
	} );
} );
