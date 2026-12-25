<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Cache;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The migrated and validated definitions the frontend renders with, so a page doesn't build and validate the
 * registry on every request. Kept for one revision: a new revision rebuilds them on the next read.
 */
class Compiled_Definitions_Cache {
	const OPTION_NAME = 'elementor_composite_widgets_compiled_definitions';
	const REVISION_KEY = 'revision';
	const DEFINITIONS_KEY = 'definitions';
	const STYLE_KEY = 'style';

	/**
	 * Fired with the ids of the definitions whose styles changed or which are gone, when a rebuild finds them, so only
	 * their widget styles are rebuilt.
	 */
	const STYLES_CHANGED_ACTION = 'elementor/composite-widgets/definitions/styles-changed';

	/**
	 * Fired when definitions are built with nothing to compare to (the stored ones are gone), so any widget styles
	 * left from the previous ones can't be told apart from current ones and are all rebuilt.
	 */
	const STYLES_RESET_ACTION = 'elementor/composite-widgets/definitions/styles-reset';

	/** @var callable(): array<string, array> Definitions by id, from the live registry. */
	private $build;

	/** @var array<string, array>|null */
	private ?array $definitions = null;

	public function __construct( callable $build ) {
		$this->build = $build;
	}

	/**
	 * @return array<string, array> Definitions by id.
	 */
	public function get(): array {
		if ( null !== $this->definitions ) {
			return $this->definitions;
		}

		$revision = Definitions_Revision::get();
		$cached = get_option( self::OPTION_NAME );

		if ( $this->is_current( $cached, $revision ) ) {
			$this->definitions = $cached[ self::DEFINITIONS_KEY ];

			return $this->definitions;
		}

		$this->definitions = ( $this->build )();

		update_option( self::OPTION_NAME, [
			self::REVISION_KEY => $revision,
			self::DEFINITIONS_KEY => $this->definitions,
		], false );

		$this->report_changed_styles( $this->get_cached_definitions( $cached ), $this->definitions );

		return $this->definitions;
	}

	public function clear(): void {
		$this->definitions = null;

		delete_option( self::OPTION_NAME );
	}

	/**
	 * Keeps the stored definitions so the next read can tell which styles changed, unlike `clear()`.
	 */
	public function mark_stale(): void {
		$this->definitions = null;
		$cached = get_option( self::OPTION_NAME );

		if ( ! is_array( $cached ) ) {
			return;
		}

		$cached[ self::REVISION_KEY ] = null;

		update_option( self::OPTION_NAME, $cached, false );
	}

	private function is_current( $cached, string $revision ): bool {
		return is_array( $cached )
			&& ( $cached[ self::REVISION_KEY ] ?? null ) === $revision
			&& is_array( $cached[ self::DEFINITIONS_KEY ] ?? null );
	}

	private function get_cached_definitions( $cached ): ?array {
		return is_array( $cached ) && is_array( $cached[ self::DEFINITIONS_KEY ] ?? null )
			? $cached[ self::DEFINITIONS_KEY ]
			: null;
	}

	private function report_changed_styles( ?array $previous, array $current ): void {
		if ( null === $previous ) {
			do_action( self::STYLES_RESET_ACTION );

			return;
		}

		$changed_ids = [];

		foreach ( $previous as $id => $definition ) {
			if ( ( $definition[ self::STYLE_KEY ] ?? null ) !== ( $current[ $id ][ self::STYLE_KEY ] ?? null ) ) {
				$changed_ids[] = (string) $id;
			}
		}

		if ( ! empty( $changed_ids ) ) {
			do_action( self::STYLES_CHANGED_ACTION, $changed_ids );
		}
	}
}
