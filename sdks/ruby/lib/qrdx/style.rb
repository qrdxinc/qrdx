# frozen_string_literal: true

module Qrdx
  # Designs (the +style+ of a code, a theme or +GET /qr+) are Hashes in the API's camelCase shape.
  # Their top-level keys, and the per-eye keys of +eyeColors+ and +eyeShapes+, may also be
  # snake_case Symbols or Strings: +{ body_pattern: "square", eye_colors: { top_left: … } }+.
  module Style
    # What the engine draws when a design leaves these out. +GET /qr+'s own defaults differ
    # (square shapes, margin 4), so +render+ sends these to draw the code the editor and the
    # other QRdx libraries draw.
    ENGINE_DEFAULTS = {
      "bodyPattern" => "circle",
      "cornerEyePattern" => "gear",
      "cornerEyeDotPattern" => "circle",
      "margin" => 0,
      "level" => "Q"
    }.freeze

    # Engine props that +GET /qr+'s +style+ doesn't take, and why.
    LOCAL_ONLY = {
      "imageSettings" => "the API takes a logo as logoIcon, logoFileId, or customLogo (a data: URL) with logoOptions",
      "exactLevel" => "the API has no exactLevel"
    }.freeze

    PER_EYE = %w[eyeColors eyeShapes].freeze

    # Dropped without an error, as the engine drops it.
    WITHDRAWN = %w[templateId].freeze

    module_function

    # "body_pattern" → "bodyPattern"; camelCase keys stay as they are.
    def camel(key)
      key.to_s.gsub(/_([a-z0-9])/) { Regexp.last_match(1).to_s.upcase }
    end

    # The design as the API takes it, with camelCase keys. Values are left as they are.
    def camelize(style)
      raise ArgumentError, "a style must be a Hash, not #{style.class}" unless style.is_a?(Hash)

      design = style.to_h do |key, value|
        name = camel(key)
        value = value.to_h { |eye, setting| [camel(eye), setting] } if PER_EYE.include?(name) && value.is_a?(Hash)
        [name, value]
      end
      design.except(*WITHDRAWN)
    end
  end
end
