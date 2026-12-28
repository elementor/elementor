import * as React from 'react';
import { act, render, screen } from '@testing-library/react';

import {
	cleanupClosedStructureFixture,
	type ClosedStructureFixture,
	setupClosedStructureFixture,
} from '../../closed-structure/__tests__/closed-structure-fixture';
import { focusWidgetField, useFieldFocus } from '../field-focus';

type FieldProps = {
	rootId?: string;
	part: string;
};

function Field( { rootId, part }: FieldProps ) {
	const ref = useFieldFocus< HTMLDivElement >( { rootId, part } );

	return (
		<div ref={ ref }>
			<input aria-label={ part } />
		</div>
	);
}

describe( 'field focus', () => {
	let fixture: ClosedStructureFixture;

	beforeEach( () => {
		fixture = setupClosedStructureFixture();
		Element.prototype.scrollIntoView = jest.fn();
	} );

	afterEach( () => {
		act( () => focusWidgetField( { ownerId: fixture.root.id, targetId: 'missing' } ) );
		cleanupClosedStructureFixture();
	} );

	it( 'should focus the field of the clicked part', () => {
		// Arrange.
		render(
			<>
				<Field rootId={ fixture.root.id } part="icon" />
				<Field rootId={ fixture.root.id } part="label" />
			</>
		);

		// Act.
		act( () => focusWidgetField( { ownerId: fixture.root.id, targetId: fixture.label.id } ) );

		// Assert.
		expect( screen.getByLabelText( 'label' ) ).toHaveFocus();
		expect( Element.prototype.scrollIntoView ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should focus a field that mounts after the request', () => {
		// Arrange.
		act( () => focusWidgetField( { ownerId: fixture.root.id, targetId: fixture.label.id } ) );

		// Act.
		render( <Field rootId={ fixture.root.id } part="label" /> );

		// Assert.
		expect( screen.getByLabelText( 'label' ) ).toHaveFocus();
	} );

	it( 'should not focus a field without a root, such as a repeater field', () => {
		// Arrange.
		render( <Field part="label" /> );

		// Act.
		act( () => focusWidgetField( { ownerId: fixture.root.id, targetId: fixture.label.id } ) );

		// Assert.
		expect( screen.getByLabelText( 'label' ) ).not.toHaveFocus();
	} );
} );
