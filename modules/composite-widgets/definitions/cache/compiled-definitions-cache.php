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
	const STYLES_REVISION_OPTION_NAME = 'elementor_composite_widgets_styles_revision';
	const REVISION_KEY = 'revision';
	const DEFINITIONS_KEY = 'definitions';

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

		return $this->definitions;
	}

	public function clear(): void {
		$this->definitions = null;

		delete_option( self::OPTION_NAME );
	}

	/**
	 * Whether the revision changed since the widget styles were last built for it. The stored revision is a small
	 * autoloaded option, so checking it on every page costs no query.
	 */
	public function has_styles_revision_changed(): bool {
		$revision = Definitions_Revision::get();

		if ( get_option( self::STYLES_REVISION_OPTION_NAME ) === $revision ) {
			return false;
		}

		update_option( self::STYLES_REVISION_OPTION_NAME, $revision, true );

		return true;
	}

	private function is_current( $cached, string $revision ): bool {
		return is_array( $cached )
			&& ( $cached[ self::REVISION_KEY ] ?? null ) === $revision
			&& is_array( $cached[ self::DEFINITIONS_KEY ] ?? null );
	}
}
