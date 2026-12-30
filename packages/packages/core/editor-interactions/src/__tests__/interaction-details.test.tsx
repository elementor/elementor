import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { fireEvent, screen, within } from '@testing-library/react';

import { Direction } from '../components/controls/direction';
import { Easing } from '../components/controls/easing';
import { Effect } from '../components/controls/effect';
import { EffectType } from '../components/controls/effect-type';
import { Trigger } from '../components/controls/trigger';
import { InteractionDetails } from '../components/interaction-details';
import type { CodeEffectFieldProps, InteractionItemValue } from '../types';
import { extractExcludedBreakpoints } from '../utils/prop-value-utils';
import { createInteractionItemValue } from './utils';

jest.mock( '../interactions-controls-registry', () => ( {
	getInteractionsControl: jest.fn(),
} ) );

const getEffectCombobox = (): HTMLElement => {
	const allComboboxes = screen.getAllByRole( 'combobox' );
	const effectSelectByProximity = allComboboxes.find( ( cb ) => {
		try {
			const container = within( cb );
			container.getByText( 'Effect' );
			return true;
		} catch {
			return false;
		}
	} );
	if ( effectSelectByProximity ) {
		return effectSelectByProximity;
	}
	const labelParent = screen.getByText( 'Effect', { selector: 'label' } );
	const labelContainer = within( labelParent );
	try {
		return labelContainer.getByRole( 'combobox' );
	} catch {
		return allComboboxes[ 1 ];
	}
};

const mockCodeEffectControl = jest.fn( ( { interaction }: { interaction: InteractionItemValue } ) => (
	<div aria-label="Code effect slot">{ interaction.interaction_id?.value }</div>
) );

describe( 'InteractionDetails', () => {
	const mockOnChange = jest.fn();

	const mockReplayControl = jest.fn( ( { value, onChange, disabled } ) => (
		<div>
			<span>Replay: { String( value ) }</span>
			<span>Disabled: { String( disabled ) }</span>
			<button onClick={ () => onChange( ! value ) }>Toggle Replay</button>
		</div>
	) );

	const mockOnPlayInteraction = jest.fn();

	const renderInteractionDetails = ( interaction: InteractionItemValue ) => {
		return renderWithTheme(
			<InteractionDetails
				interaction={ interaction }
				onChange={ mockOnChange }
				onPlayInteraction={ mockOnPlayInteraction }
			/>
		);
	};

	beforeEach( () => {
		jest.clearAllMocks();
		const { getInteractionsControl } = require( '../interactions-controls-registry' );

		getInteractionsControl.mockImplementation( ( type: string ) => {
			if ( type === 'trigger' ) {
				return {
					component: Trigger,
				};
			}

			if ( type === 'effect' ) {
				return {
					component: Effect,
				};
			}

			if ( type === 'replay' ) {
				return {
					component: mockReplayControl,
				};
			}

			if ( type === 'easing' ) {
				return {
					component: Easing,
				};
			}

			if ( type === 'direction' ) {
				return {
					component: Direction,
				};
			}

			if ( type === 'effectType' ) {
				return {
					component: EffectType,
				};
			}

			if ( type === 'codeEffect' ) {
				return {
					component: mockCodeEffectControl,
				};
			}

			return null;
		} );
	} );

	afterEach( () => {
		delete window.ElementorInteractionsConfig;
	} );

	describe( 'Code effect', () => {
		const enableCodeInteractions = ( enabled: boolean ) => {
			window.ElementorInteractionsConfig = { codeInteractionsEnabled: enabled } as never;
		};

		it( 'should render the code effect slot with the interaction and hide the timing fields', () => {
			// Arrange
			enableCodeInteractions( true );
			const interaction = createInteractionItemValue( { effect: 'code', interactionId: 'code-1' } );

			// Act
			renderInteractionDetails( interaction );

			// Assert
			expect( screen.getByLabelText( 'Code effect slot' ) ).toHaveTextContent( 'code-1' );
			[ 'Effect', 'Type', 'Direction', 'Easing', 'Duration', 'Delay', 'Replay', 'Repeat' ].forEach( ( label ) => {
				expect( screen.queryByLabelText( `${ label } control` ) ).not.toBeInTheDocument();
			} );
		} );

		it( 'should not render the code effect slot when the experiment is inactive', () => {
			// Arrange
			enableCodeInteractions( false );
			const interaction = createInteractionItemValue( { effect: 'code' } );

			// Act
			renderInteractionDetails( interaction );

			// Assert
			expect( screen.queryByLabelText( 'Code effect slot' ) ).not.toBeInTheDocument();
			expect( screen.getByLabelText( 'Duration control' ) ).toBeInTheDocument();
		} );

		it( 'should keep the regular fields when no code effect control is registered', () => {
			// Arrange
			enableCodeInteractions( true );
			const { getInteractionsControl } = require( '../interactions-controls-registry' );
			const registeredControl = getInteractionsControl.getMockImplementation();
			getInteractionsControl.mockImplementation( ( type: string ) =>
				'codeEffect' === type ? undefined : registeredControl( type )
			);
			const interaction = createInteractionItemValue( { effect: 'code' } );

			// Act
			renderInteractionDetails( interaction );

			// Assert
			expect( screen.queryByLabelText( 'Code effect slot' ) ).not.toBeInTheDocument();
			expect( screen.getByLabelText( 'Duration control' ) ).toBeInTheDocument();
		} );

		it( 'should tell the code effect control which element is edited', () => {
			// Arrange
			enableCodeInteractions( true );
			const CodeEffect = jest.fn( () => null );
			const { getInteractionsControl } = require( '../interactions-controls-registry' );
			getInteractionsControl.mockImplementation( () => ( { component: CodeEffect } ) );

			// Act
			renderWithTheme(
				<InteractionDetails
					elementId="card"
					interaction={ createInteractionItemValue( { effect: 'code' } ) }
					onChange={ mockOnChange }
					onPlayInteraction={ mockOnPlayInteraction }
				/>
			);

			// Assert
			expect( CodeEffect ).toHaveBeenCalledWith(
				expect.objectContaining( { elementId: 'card' } ),
				expect.anything()
			);
		} );

		it( 'should keep the code effect when the trigger changes', () => {
			// Arrange
			enableCodeInteractions( true );
			const interaction = createInteractionItemValue( { effect: 'code' } );
			const codeEffect = { $$type: 'code-effect', value: {} };
			interaction.animation.value.code_effect = codeEffect;
			renderInteractionDetails( interaction );

			// Act
			fireEvent.mouseDown( within( screen.getByLabelText( 'Trigger control' ) ).getByRole( 'combobox' ) );
			fireEvent.click( screen.getByRole( 'option', { name: /scroll into view/i, hidden: true } ) );

			// Assert
			const updatedInteraction = mockOnChange.mock.calls[ 0 ][ 0 ];
			expect( updatedInteraction.animation.value.code_effect ).toEqual( codeEffect );
		} );

		it( 'should keep fires_event unchanged when the code effect changes', () => {
			// Arrange
			enableCodeInteractions( true );
			const interaction = createInteractionItemValue( { effect: 'code' } );
			interaction.animation.value.fires_event = { $$type: 'string', value: 'ready' };
			renderInteractionDetails( interaction );

			// Act
			const slotProps = mockCodeEffectControl.mock.calls.at( -1 )?.[ 0 ] as never as CodeEffectFieldProps;
			slotProps.onChange( { $$type: 'code-effect', value: {} } );

			// Assert
			const updatedInteraction = mockOnChange.mock.calls[ 0 ][ 0 ];
			expect( updatedInteraction.animation.value.fires_event ).toEqual( { $$type: 'string', value: 'ready' } );
		} );

		it( 'should write the listened event through onEventChange', () => {
			// Arrange
			enableCodeInteractions( true );
			const interaction = createInteractionItemValue( { trigger: 'event', effect: 'code' } );
			renderInteractionDetails( interaction );

			// Act
			const slotProps = mockCodeEffectControl.mock.calls.at( -1 )?.[ 0 ] as never as CodeEffectFieldProps;
			slotProps.onEventChange?.( 'done' );

			// Assert
			const updatedInteraction = mockOnChange.mock.calls[ 0 ][ 0 ];
			expect( updatedInteraction.animation.value.event ).toEqual( { $$type: 'string', value: 'done' } );
		} );

		it( 'should drop the listened event when the trigger stops being event', () => {
			// Arrange
			enableCodeInteractions( true );
			const interaction = createInteractionItemValue( { trigger: 'event', effect: 'code' } );
			interaction.animation.value.event = { $$type: 'string', value: 'ready' };
			renderInteractionDetails( interaction );

			// Act
			fireEvent.mouseDown( within( screen.getByLabelText( 'Trigger control' ) ).getByRole( 'combobox' ) );
			fireEvent.click( screen.getByRole( 'option', { name: /scroll into view/i, hidden: true } ) );

			// Assert
			const updatedInteraction = mockOnChange.mock.calls[ 0 ][ 0 ];
			expect( updatedInteraction.animation.value.event ).toBeUndefined();
		} );
	} );

	describe( 'Code-only triggers', () => {
		const CODE_ONLY_TRIGGER = 'drag';

		beforeEach( () => {
			window.ElementorInteractionsConfig = {
				constants: { codeEffectOnlyTriggers: [ CODE_ONLY_TRIGGER ] },
			} as never;
		} );

		it( 'should reset a code-only trigger when the effect changes to a non-code effect', () => {
			// Arrange
			const interaction = createInteractionItemValue( { trigger: CODE_ONLY_TRIGGER, effect: 'fade' } );
			renderInteractionDetails( interaction );

			// Act
			fireEvent.mouseDown( getEffectCombobox() );
			fireEvent.click( screen.getByRole( 'option', { name: /slide/i, hidden: true } ) );

			// Assert
			expect( mockOnChange.mock.calls[ 0 ][ 0 ].trigger.value ).toBe( 'load' );
		} );

		it( 'should keep a code-only trigger when the effect stays code', () => {
			// Arrange
			const interaction = createInteractionItemValue( { trigger: CODE_ONLY_TRIGGER, effect: 'code' } );
			renderInteractionDetails( interaction );

			// Act
			fireEvent.mouseDown( within( screen.getByLabelText( 'Trigger control' ) ).getByRole( 'combobox' ) );
			fireEvent.click( screen.getByRole( 'option', { name: /scroll into view/i, hidden: true } ) );

			// Assert
			expect( mockOnChange.mock.calls[ 0 ][ 0 ].trigger.value ).toBe( 'scrollIn' );
		} );
	} );

	describe( 'Rendering', () => {
		it( 'should render with default values', () => {
			const interaction = createInteractionItemValue();

			renderInteractionDetails( interaction );

			expect( screen.getByText( 'Trigger' ) ).toBeInTheDocument();
			expect( screen.getByText( 'Effect' ) ).toBeInTheDocument();
			expect( screen.getByText( 'Type' ) ).toBeInTheDocument();
			expect( screen.getByText( 'Direction' ) ).toBeInTheDocument();
			expect( screen.getByText( 'Duration' ) ).toBeInTheDocument();
			expect( screen.getByText( 'Delay' ) ).toBeInTheDocument();
			expect( screen.getByText( 'Easing' ) ).toBeInTheDocument();
		} );

		it( 'should not render scrollOn-only controls for load or scrollIn triggers', () => {
			// Arrange + Assert (load)
			renderInteractionDetails( createInteractionItemValue( { trigger: 'load' } ) );
			expect( screen.queryByText( 'Relative To' ) ).not.toBeInTheDocument();
			expect( screen.queryByText( 'End' ) ).not.toBeInTheDocument();
			expect( screen.queryByText( 'Start' ) ).not.toBeInTheDocument();

			// Arrange + Assert (scrollIn)
			renderInteractionDetails( createInteractionItemValue( { trigger: 'scrollIn' } ) );
			expect( screen.queryByText( 'Relative To' ) ).not.toBeInTheDocument();
			expect( screen.queryByText( 'End' ) ).not.toBeInTheDocument();
			expect( screen.queryByText( 'Start' ) ).not.toBeInTheDocument();
		} );

		it( 'should render with custom values', () => {
			const interaction = createInteractionItemValue( {
				trigger: 'scrollIn',
				effect: 'slide',
				type: 'out',
				direction: 'top',
				duration: 500,
				delay: 200,
				replay: true,
				easing: 'easeIn',
			} );

			renderInteractionDetails( interaction );

			expect( screen.getByText( 'Trigger' ) ).toBeInTheDocument();
			expect( screen.getByText( 'Effect' ) ).toBeInTheDocument();
			expect( screen.getByText( 'Type' ) ).toBeInTheDocument();
			expect( screen.getByText( 'Direction' ) ).toBeInTheDocument();
			expect( screen.getByText( 'Duration' ) ).toBeInTheDocument();
			expect( screen.getByText( 'Delay' ) ).toBeInTheDocument();
		} );

		it( 'should not render replay control for load trigger', () => {
			const interaction = createInteractionItemValue( {
				trigger: 'load',
			} );

			renderInteractionDetails( interaction );

			expect( screen.queryByText( 'Replay' ) ).not.toBeInTheDocument();
			expect( screen.queryByRole( 'button', { name: /toggle replay/i } ) ).not.toBeInTheDocument();
		} );

		it( 'should render replay control for scrollIn trigger', () => {
			const interaction = createInteractionItemValue( {
				trigger: 'scrollIn',
			} );

			renderInteractionDetails( interaction );

			expect( screen.getByText( 'Replay' ) ).toBeInTheDocument();
			expect( screen.getByRole( 'button', { name: /toggle replay/i } ) ).toBeInTheDocument();
		} );

		it( 'should render replay control for scrollOut trigger', () => {
			const originalWarn = global.console.warn;
			global.console.warn = jest.fn();
			try {
				const interaction = createInteractionItemValue( {
					trigger: 'scrollOut',
				} );

				renderInteractionDetails( interaction );

				expect( screen.getByText( 'Replay' ) ).toBeInTheDocument();
				expect( screen.getByRole( 'button', { name: /toggle replay/i } ) ).toBeInTheDocument();
			} finally {
				global.console.warn = originalWarn;
			}
		} );

		it( 'should render replay control as disabled', () => {
			const interaction = createInteractionItemValue( {
				trigger: 'scrollIn',
				replay: false,
			} );

			renderInteractionDetails( interaction );

			expect( screen.getByText( 'Disabled: true' ) ).toBeInTheDocument();
		} );
	} );

	describe( 'Trigger menu options', () => {
		it( 'should show "While scrolling" option as disabled in the trigger menu', () => {
			const interaction = createInteractionItemValue( { trigger: 'load' } );

			renderInteractionDetails( interaction );

			const comboboxes = screen.getAllByRole( 'combobox' );
			const triggerSelect = comboboxes[ 0 ];

			fireEvent.mouseDown( triggerSelect );

			// Sanity: core UI enables only these trigger options.
			expect( screen.getByRole( 'option', { name: /page load/i, hidden: true } ) ).toBeInTheDocument();
			expect( screen.getByRole( 'option', { name: /scroll into view/i, hidden: true } ) ).toBeInTheDocument();

			// Guard: Pro-only trigger should be present but disabled in the core trigger control.
			const scrollOnOption = screen.getByRole( 'option', { name: /while scrolling/i, hidden: true } );
			expect( scrollOnOption ).toBeInTheDocument();
			expect( scrollOnOption ).toHaveAttribute( 'aria-disabled', 'true' );
		} );
	} );

	describe( 'onChange callback', () => {
		it( 'should call onChange when trigger changes', () => {
			const interaction = createInteractionItemValue( {
				trigger: 'load',
				effect: 'fade',
				type: 'in',
				duration: 300,
				delay: 0,
			} );

			renderInteractionDetails( interaction );

			const comboboxes = screen.getAllByRole( 'combobox' );
			const triggerSelect = comboboxes[ 0 ];
			fireEvent.mouseDown( triggerSelect );
			const scrollInOption = screen.getByRole( 'option', { name: /scroll into view/i, hidden: true } );
			fireEvent.click( scrollInOption );

			expect( mockOnChange ).toHaveBeenCalledTimes( 1 );
			const updatedInteraction = mockOnChange.mock.calls[ 0 ][ 0 ];
			expect( updatedInteraction.trigger.value ).toBe( 'scrollIn' );
			expect( updatedInteraction.animation.value.effect.value ).toBe( 'fade' );
			expect( updatedInteraction.animation.value.type.value ).toBe( 'in' );
		} );

		it( 'should call onChange when effect changes', () => {
			const interaction = createInteractionItemValue( {
				trigger: 'load',
				effect: 'fade',
				type: 'in',
				duration: 300,
				delay: 0,
			} );

			renderInteractionDetails( interaction );

			const effectSelect = getEffectCombobox();
			fireEvent.mouseDown( effectSelect );
			const slideOption = screen.getByRole( 'option', { name: /slide/i, hidden: true } );
			fireEvent.click( slideOption );

			expect( mockOnChange ).toHaveBeenCalledTimes( 1 );
			const updatedInteraction = mockOnChange.mock.calls[ 0 ][ 0 ];
			expect( updatedInteraction.animation.value.effect.value ).toBe( 'slide' );
			expect( updatedInteraction.animation.value.direction.value ).toBe( 'top' );
		} );

		it( 'should call onChange when type changes', () => {
			const interaction = createInteractionItemValue( {
				trigger: 'load',
				effect: 'fade',
				type: 'in',
				duration: 300,
				delay: 0,
			} );

			renderInteractionDetails( interaction );

			const typeButtons = screen.getAllByRole( 'button' );
			const outButton = typeButtons.find( ( button ) => button.textContent === 'Out' );
			if ( outButton ) {
				fireEvent.click( outButton );
			}

			expect( mockOnChange ).toHaveBeenCalledTimes( 1 );
			const updatedInteraction = mockOnChange.mock.calls[ 0 ][ 0 ];
			expect( updatedInteraction.animation.value.type.value ).toBe( 'out' );
		} );

		it( 'should call onChange when direction changes', () => {
			const interaction = createInteractionItemValue( {
				trigger: 'load',
				effect: 'slide',
				type: 'in',
				direction: 'top',
				duration: 300,
				delay: 0,
			} );

			renderInteractionDetails( interaction );

			const directionButtons = screen.getAllByRole( 'button' );
			const bottomButton = directionButtons.find(
				( button ) => button.getAttribute( 'aria-label' )?.includes( 'bottom' )
			);
			if ( bottomButton ) {
				fireEvent.click( bottomButton );
			}

			expect( mockOnChange ).toHaveBeenCalledTimes( 1 );
			const updatedInteraction = mockOnChange.mock.calls[ 0 ][ 0 ];
			expect( updatedInteraction.animation.value.direction.value ).toBe( 'bottom' );
		} );

		it( 'should keep a default direction for slide when the last direction toggle is cleared', () => {
			const interaction = createInteractionItemValue( {
				trigger: 'load',
				effect: 'slide',
				type: 'in',
				direction: 'top',
				duration: 300,
				delay: 0,
			} );

			renderInteractionDetails( interaction );

			const topButton = screen.getByRole( 'button', { name: 'From top' } );
			expect( topButton ).toHaveAttribute( 'aria-pressed', 'true' );
			fireEvent.click( topButton );

			expect( mockOnChange ).toHaveBeenCalledTimes( 1 );
			const updatedInteraction = mockOnChange.mock.calls[ 0 ][ 0 ];
			expect( updatedInteraction.animation.value.direction.value ).toBe( 'top' );
		} );

		it( 'should call onChange when duration changes', () => {
			const interaction = createInteractionItemValue( {
				trigger: 'load',
				effect: 'fade',
				type: 'in',
				duration: 300,
				delay: 0,
			} );

			renderInteractionDetails( interaction );

			const sizeInputs = screen.getAllByRole( 'spinbutton' );
			const durationInput = sizeInputs[ 0 ];

			expect( durationInput ).toHaveValue( 300 );

			fireEvent.input( durationInput, { target: { value: 354 } } );

			expect( mockOnChange ).toHaveBeenCalledTimes( 1 );
			const updatedInteraction = mockOnChange.mock.calls[ 0 ][ 0 ];
			expect( updatedInteraction.animation.value.timing_config.value.duration.value ).toEqual( {
				size: 354,
				unit: 'ms',
			} );
		} );

		it( 'should keep the code effect when another field changes', () => {
			// Arrange
			const interaction = createInteractionItemValue( { effect: 'code', duration: 300 } );
			const codeEffect = {
				$$type: 'code-effect',
				value: { options: { $$type: 'code-effect-options', value: [] } },
			};
			interaction.animation.value.code_effect = codeEffect;

			renderInteractionDetails( interaction );

			// Act
			fireEvent.input( screen.getAllByRole( 'spinbutton' )[ 0 ], { target: { value: 354 } } );

			// Assert
			const updatedInteraction = mockOnChange.mock.calls[ 0 ][ 0 ];
			expect( updatedInteraction.animation.value.code_effect ).toEqual( codeEffect );
		} );

		it( 'should call onChange when delay changes', () => {
			const interaction = createInteractionItemValue( {
				trigger: 'load',
				effect: 'fade',
				type: 'in',
				duration: 300,
				delay: 0,
			} );

			renderInteractionDetails( interaction );

			const sizeInputs = screen.getAllByRole( 'spinbutton' );
			const durationInput = sizeInputs[ 1 ];

			expect( durationInput ).toHaveValue( 0 );

			fireEvent.input( durationInput, { target: { value: 200 } } );

			expect( mockOnChange ).toHaveBeenCalledTimes( 1 );
			const updatedInteraction = mockOnChange.mock.calls[ 0 ][ 0 ];
			expect( updatedInteraction.animation.value.timing_config.value.delay.value ).toEqual( {
				size: 200,
				unit: 'ms',
			} );
		} );

		it( 'should prevent negative values for duration', () => {
			const interaction = createInteractionItemValue( {
				trigger: 'load',
				effect: 'fade',
				type: 'in',
				duration: 0,
				delay: 0,
			} );

			renderInteractionDetails( interaction );

			const sizeInputs = screen.getAllByRole( 'spinbutton' );
			fireEvent.keyDown( sizeInputs[ 0 ], { key: '-' } );

			expect( mockOnChange ).not.toHaveBeenCalled();
		} );

		it( 'should call onChange when replay changes', () => {
			const interaction = createInteractionItemValue( {
				trigger: 'scrollIn',
				replay: false,
			} );

			renderInteractionDetails( interaction );

			const toggleButton = screen.getByRole( 'button', { name: /toggle replay/i } );
			fireEvent.click( toggleButton );

			expect( mockOnChange ).toHaveBeenCalledTimes( 1 );
			const updatedInteraction = mockOnChange.mock.calls[ 0 ][ 0 ];
			expect( updatedInteraction.animation.value.config?.value.replay.value ).toBe( true );
		} );
	} );

	describe( 'State preservation', () => {
		it( 'should preserve all unchanged values when updating trigger', () => {
			const interaction = createInteractionItemValue( {
				trigger: 'load',
				effect: 'fade',
				type: 'in',
				direction: 'left',
				duration: 500,
				delay: 200,
			} );

			renderInteractionDetails( interaction );

			const comboboxes = screen.getAllByRole( 'combobox' );
			const triggerSelect = comboboxes[ 0 ];
			fireEvent.mouseDown( triggerSelect );
			const scrollInOption = screen.getByRole( 'option', { name: /scroll into view/i, hidden: true } );
			fireEvent.click( scrollInOption );

			const updatedInteraction = mockOnChange.mock.calls[ 0 ][ 0 ];
			expect( updatedInteraction.animation.value.effect.value ).toBe( 'fade' );
			expect( updatedInteraction.animation.value.type.value ).toBe( 'in' );
			expect( updatedInteraction.animation.value.direction.value ).toBe( 'left' );
			expect( updatedInteraction.animation.value.timing_config.value.duration.value ).toEqual( {
				size: 500,
				unit: 'ms',
			} );
			expect( updatedInteraction.animation.value.timing_config.value.delay.value ).toEqual( {
				size: 200,
				unit: 'ms',
			} );
		} );

		it( 'should preserve breakpoints when updating other properties', () => {
			const interaction = createInteractionItemValue( {
				trigger: 'load',
				effect: 'fade',
				type: 'in',
				duration: 300,
				delay: 0,
				excludedBreakpoints: [ 'desktop', 'tablet' ],
			} );

			renderInteractionDetails( interaction );

			const effectSelect = getEffectCombobox();
			fireEvent.mouseDown( effectSelect );
			const slideOption = screen.getByRole( 'option', { name: /slide/i, hidden: true } );
			fireEvent.click( slideOption );

			const updatedInteraction = mockOnChange.mock.calls[ 0 ][ 0 ];
			expect( updatedInteraction.breakpoints ).toBeDefined();

			const excluded = extractExcludedBreakpoints( updatedInteraction.breakpoints );
			expect( excluded ).toEqual( [ 'desktop', 'tablet' ] );
		} );

		it( 'should preserve all unchanged values when updating effect', () => {
			const interaction = createInteractionItemValue( {
				trigger: 'load',
				effect: 'fade',
				type: 'out',
				direction: 'right',
				duration: 750,
				delay: 100,
			} );

			renderInteractionDetails( interaction );

			const effectSelect = getEffectCombobox();
			fireEvent.mouseDown( effectSelect );
			const scaleOption = screen.getByRole( 'option', { name: /scale/i, hidden: true } );
			fireEvent.click( scaleOption );

			const updatedInteraction = mockOnChange.mock.calls[ 0 ][ 0 ];
			expect( updatedInteraction.trigger.value ).toBe( 'load' );
			expect( updatedInteraction.animation.value.type.value ).toBe( 'out' );
			expect( updatedInteraction.animation.value.direction.value ).toBe( 'right' );
			expect( updatedInteraction.animation.value.timing_config.value.duration.value ).toEqual( {
				size: 750,
				unit: 'ms',
			} );
			expect( updatedInteraction.animation.value.timing_config.value.delay.value ).toEqual( {
				size: 100,
				unit: 'ms',
			} );
		} );

		it( 'should preserve replay value when updating other properties', () => {
			const interaction = createInteractionItemValue( {
				trigger: 'scrollIn',
				effect: 'fade',
				type: 'in',
				duration: 300,
				delay: 0,
				replay: true,
			} );

			renderInteractionDetails( interaction );

			const effectSelect = getEffectCombobox();
			fireEvent.mouseDown( effectSelect );
			const slideOption = screen.getByRole( 'option', { name: /slide/i, hidden: true } );
			fireEvent.click( slideOption );

			const updatedInteraction = mockOnChange.mock.calls[ 0 ][ 0 ];
			expect( updatedInteraction.animation.value.config?.value.replay.value ).toBe( true );
		} );
	} );

	describe( 'Edge cases', () => {
		it( 'should handle missing config value', () => {
			const interaction = createInteractionItemValue( {
				trigger: 'scrollIn',
			} );
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			( interaction.animation.value as any ).config = undefined;

			renderInteractionDetails( interaction );

			expect( screen.getByText( 'Replay' ) ).toBeInTheDocument();
			expect( screen.getByText( 'Replay: false' ) ).toBeInTheDocument();
		} );

		it( 'should handle missing direction value', () => {
			const interaction = createInteractionItemValue( {
				trigger: 'load',
				effect: 'slide',
				type: 'in',
			} );
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			interaction.animation.value.direction = undefined as any;

			renderInteractionDetails( interaction );

			expect( screen.getByText( 'Direction' ) ).toBeInTheDocument();
		} );

		it( 'should handle missing replay control from registry', () => {
			const { getInteractionsControl } = require( '../interactions-controls-registry' );
			getInteractionsControl.mockReturnValue( null );

			const interaction = createInteractionItemValue( {
				trigger: 'scrollIn',
			} );

			renderInteractionDetails( interaction );

			expect( screen.queryByText( 'Replay' ) ).not.toBeInTheDocument();
			expect( screen.queryByRole( 'button', { name: /toggle replay/i } ) ).not.toBeInTheDocument();
		} );
	} );

	describe( 'Start / End (size)', () => {
		let startControlProps: { value: unknown; onChange: ( v: unknown ) => void };
		let endControlProps: { value: unknown; onChange: ( v: unknown ) => void };

		const MockStartControl = ( props: { value: unknown; onChange: ( v: unknown ) => void } ) => {
			startControlProps = props;
			return (
				<div data-testid="start-control">
					<span data-value={ JSON.stringify( props.value ) } />
					<button type="button" onClick={ () => props.onChange( '25' ) }>
						Set start 25%
					</button>
				</div>
			);
		};

		const MockEndControl = ( props: { value: unknown; onChange: ( v: unknown ) => void } ) => {
			endControlProps = props;
			return (
				<div data-testid="end-control">
					<span data-value={ JSON.stringify( props.value ) } />
					<button type="button" onClick={ () => props.onChange( '75' ) }>
						Set end 75%
					</button>
				</div>
			);
		};

		beforeEach( () => {
			const { getInteractionsControl } = require( '../interactions-controls-registry' );
			getInteractionsControl.mockImplementation( ( type: string ) => {
				if ( type === 'trigger' ) {
					return { component: Trigger };
				}
				if ( type === 'effect' ) {
					return { component: Effect };
				}
				if ( type === 'replay' ) {
					return { component: mockReplayControl };
				}
				if ( type === 'easing' ) {
					return { component: Easing };
				}
				if ( type === 'start' ) {
					return { component: MockStartControl };
				}
				if ( type === 'end' ) {
					return { component: MockEndControl };
				}
				if ( type === 'relativeTo' ) {
					return { component: () => <div data-testid="relative-to" /> };
				}
				return null;
			} );
		} );

		it( 'should render Start and End when trigger is scrollOn', () => {
			const interaction = createInteractionItemValue( {
				trigger: 'scrollOn',
				start: 85,
				end: 15,
			} );

			renderInteractionDetails( interaction );

			expect( screen.getByText( 'Start' ) ).toBeInTheDocument();
			expect( screen.getByText( 'End' ) ).toBeInTheDocument();

			// eslint-disable-next-line testing-library/no-test-id-queries
			expect( screen.getByTestId( 'start-control' ) ).toBeInTheDocument();

			// eslint-disable-next-line testing-library/no-test-id-queries
			expect( screen.getByTestId( 'end-control' ) ).toBeInTheDocument();
		} );

		it( 'should not render Start or End when trigger is load', () => {
			const interaction = createInteractionItemValue( { trigger: 'load' } );

			renderInteractionDetails( interaction );

			expect( screen.queryByText( 'Start' ) ).not.toBeInTheDocument();
			expect( screen.queryByText( 'End' ) ).not.toBeInTheDocument();
		} );

		it( 'should pass value to StartControl as size string value', () => {
			const interaction = createInteractionItemValue( {
				trigger: 'scrollOn',
				start: 85,
				end: 15,
			} );

			renderInteractionDetails( interaction );

			expect( startControlProps ).toBeDefined();
			const value = startControlProps.value;

			expect( value ).toEqual( '85' );
		} );

		it( 'should call onChange with size string value when StartControl onChange is called', () => {
			const interaction = createInteractionItemValue( {
				trigger: 'scrollOn',
				start: 85,
				end: 15,
			} );

			renderInteractionDetails( interaction );

			fireEvent.click( screen.getByRole( 'button', { name: /set start 25%/i } ) );

			expect( mockOnChange ).toHaveBeenCalled();

			const updated = mockOnChange.mock.calls[ 0 ][ 0 ];
			const start = updated.animation.value.config?.value?.start;

			expect( start ).toEqual( {
				$$type: 'size',
				value: {
					size: 25,
					unit: '%',
				},
			} );
		} );

		it( 'should call onChange with size string when EndControl onChange is called', () => {
			const interaction = createInteractionItemValue( {
				trigger: 'scrollOn',
				start: 85,
				end: 15,
			} );

			renderInteractionDetails( interaction );

			fireEvent.click( screen.getByRole( 'button', { name: /set end 75%/i } ) );

			expect( mockOnChange ).toHaveBeenCalled();

			const updated = mockOnChange.mock.calls[ 0 ][ 0 ];
			const end = updated.animation.value.config?.value?.end;

			expect( end ).toEqual( {
				$$type: 'size',
				value: {
					size: 75,
					unit: '%',
				},
			} );
		} );

		it( 'should use default size for start when config has no start', () => {
			const interaction = createInteractionItemValue( {
				trigger: 'scrollOn',
				end: 15,
			} );

			renderInteractionDetails( interaction );

			const startValue = startControlProps.value;

			expect( startValue ).toEqual( '85' );
		} );

		it( 'should use default size for end when config has no end', () => {
			const interaction = createInteractionItemValue( {
				trigger: 'scrollOn',
				start: 85,
			} );

			renderInteractionDetails( interaction );

			const endValue = endControlProps.value;

			expect( endValue ).toEqual( '15' );
		} );
	} );
} );
