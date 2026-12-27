# frozen_string_literal: true

require "securerandom"

module Qrdx
  # The default of the optional fields of +create+ and +update+ calls: a field left out isn't
  # sent, while +nil+ sends +null+ (which clears the fields the API lets you clear).
  OMIT = Object.new.tap { |omit| def omit.inspect = "Qrdx::OMIT" }.freeze

  # What the resources share.
  # @api private
  class Resource
    def initialize(client)
      @client = client
      freeze
    end

    private

    def perform(verb, path, parse, **)
      @client.perform(Request.build(verb, path, parse, **))
    end

    # The fields that were passed: OMIT left out, nil kept.
    def fields(**values)
      values.reject { |_key, value| value.equal?(OMIT) }
    end

    def segment(id)
      text = id.to_s
      raise ArgumentError, "an id can't be empty" if text.empty?

      URI.encode_uri_component(text)
    end

    def style_of(style)
      style.equal?(OMIT) || style.nil? ? style : Style.camelize(style)
    end

    # Every item of a list, page by page: +fetch+ takes an offset and returns a Page.
    def paginate(&fetch)
      Enumerator.new do |yielder|
        offset = 0
        loop do
          page = fetch.call(offset)
          page.each { |item| yielder << item }
          break if page.empty? || !page.more?

          offset += page.size
        end
      end
    end
  end

  # Dynamic codes: +client.codes+.
  class Codes < Resource
    # One page of codes (+GET /codes+). +status+ is "active" (the default), "archived" or "all".
    def list(status: nil, q: nil, limit: nil, offset: nil)
      perform("GET", "/codes", Parse.page(Code), query: { status:, q:, limit:, offset: })
    end

    # Every code, page by page: an Enumerator without a block (+client.codes.each.lazy…+).
    def each(status: nil, q: nil, page_size: 100, &block)
      codes = paginate { |offset| list(status:, q:, limit: page_size, offset:) }
      block ? codes.each(&block) : codes
    end

    # Creates a dynamic code (+POST /codes+). Its +short_link+ is what the QR code encodes.
    #
    # Each call sends an +Idempotency-Key+ (+idempotency_key+, or a new UUID), so a retry after a
    # timeout returns the code the first try made.
    #
    # +link_preview:+ is the card chat and social apps show when the short link is shared: a
    # LinkPreview or a Hash with +title+, +description+ and +image+. +age_gate:+ is a screen before
    # the code opens (Pro and Business): an AgeGate, or a Hash in its shape (snake_case or camelCase
    # keys).
    def create(
      destination_url:, title: OMIT, style: OMIT, domain_id: OMIT, slug: OMIT, link_preview: OMIT, age_gate: OMIT,
      idempotency_key: nil
    )
      body = fields(
        destinationUrl: destination_url, title:, style: style_of(style), domainId: domain_id, slug:,
        linkPreview: link_preview_of(link_preview), ageGate: age_gate_of(age_gate)
      )
      perform(
        "POST", "/codes", Parse.data(Code),
        body:, headers: create_headers(idempotency_key, false), retry_safe: true
      )
    end

    # Creates up to 1,000 codes in one request, all or nothing (Pro). Each code is a Hash with the
    # fields of +create+ (+destination_url:+, +title:+, +style:+, +domain_id:+, +slug:+).
    def create_many(codes, idempotency_key: nil)
      create_batch(codes, Code, idempotency_key, false)
    end

    # +create_many+ with +Prefer: return=minimal+: each code comes back as a CodeSummary (id, links,
    # destination, title, status, creation time) instead of a full Code, so a large batch answers
    # faster and stays under the 4 MB a response can carry. +get+ returns a code in full.
    def create_many_minimal(codes, idempotency_key: nil)
      create_batch(codes, CodeSummary, idempotency_key, true)
    end

    def get(id)
      perform("GET", "/codes/#{segment(id)}", Parse.data(Code))
    end

    # Changes a code (+PATCH /codes/{id}+): only the fields you pass are sent. +link_preview:+
    # replaces the whole card and +age_gate:+ the whole gate; +nil+ removes either.
    def update(
      id, destination_url: OMIT, title: OMIT, style: OMIT, domain_id: OMIT, slug: OMIT, archived: OMIT, kind: OMIT,
      page_id: OMIT, page: OMIT, precise_location: OMIT, link_preview: OMIT, age_gate: OMIT
    )
      page = page.to_h { |key, value| [Style.camel(key), value] } if page.is_a?(Hash)
      body = fields(
        destinationUrl: destination_url, title:, style: style_of(style), domainId: domain_id, slug:, archived:, kind:,
        pageId: page_id, page:, preciseLocation: precise_location, linkPreview: link_preview_of(link_preview),
        ageGate: age_gate_of(age_gate)
      )
      raise ArgumentError, "update needs at least one field to change" if body.empty?

      perform("PATCH", "/codes/#{segment(id)}", Parse.data(Code), body:)
    end

    def delete(id)
      perform("DELETE", "/codes/#{segment(id)}", Parse.data(Deleted))
    end

    # Scan analytics for a range (+GET /codes/{id}/scans+). +limit+ above 0 adds individual
    # scans (+events+), newest first; pass +next_before+ back as +before+ for the next ones.
    def scans(id, range: nil, limit: nil, before: nil)
      perform("GET", "/codes/#{segment(id)}/scans", Parse.data(ScanAnalytics), query: { range:, limit:, before: })
    end

    # The workspace's live codes that won't work for someone scanning them, the worst and most
    # scanned first (+GET /health+), from QRdx's last checks: the request never visits a
    # destination. +type+ is +destination+, +domain+, +page+, +schedule+, +scan-limit+ or
    # +traffic+; +severity+ is +critical+, +warning+ or +review+; +limit+ is 1 to 500 (100 by default).
    def health(type: nil, severity: nil, limit: nil)
      perform("GET", "/health", Parse.data(HealthReport), query: { type:, severity:, limit: })
    end

    # Every individual scan in the range, newest first, following +next_before+.
    def each_scan_event(id, range: nil, page_size: 500, &block)
      events = Enumerator.new do |yielder|
        before = nil # : String?
        loop do
          result = scans(id, range:, limit: page_size, before:)
          (result.events || []).each { |event| yielder << event }
          before = result.next_before
          break if before.nil? || before.empty?
        end
      end
      block ? events.each(&block) : events
    end

    private

    def create_batch(codes, model, idempotency_key, minimal)
      raise ArgumentError, "create_many needs at least one code" if codes.empty?

      body = codes.map { |code| code_row(code) }
      parse = lambda do |response|
        data = Parse.field(response, "data")
        data.is_a?(Array) ? Parse.list_of(model, data) : [model.from_api(data)]
      end
      perform("POST", "/codes", parse, body:, headers: create_headers(idempotency_key, minimal), retry_safe: true)
    end

    def create_headers(idempotency_key, minimal)
      # A key per call, so a retry after a timeout never creates codes twice
      { "Idempotency-Key" => idempotency_key || SecureRandom.uuid, "Prefer" => minimal ? "return=minimal" : nil }
    end

    def code_row(code)
      raise ArgumentError, "each code must be a Hash, not #{code.class}" unless code.is_a?(Hash)

      row = code.to_h { |key, value| [Style.camel(key), value] }
      row["style"] = Style.camelize(row["style"]) if row["style"].is_a?(Hash)
      row["linkPreview"] = link_preview_of(row["linkPreview"]) if row.key?("linkPreview")
      row["ageGate"] = age_gate_of(row["ageGate"]) if row.key?("ageGate")
      row
    end

    # An age gate as the API takes it: a model's hash, or a Hash with its keys in camelCase at
    # every level (+under_age_url+ → +underAgeUrl+).
    def age_gate_of(gate)
      case gate
      when Model then gate.raw
      when Hash then gate.to_h { |key, value| [Style.camel(key), age_gate_of(value)] }
      else gate
      end
    end

    def link_preview_of(preview)
      case preview
      when Model then preview.raw
      when Hash then preview.to_h { |key, value| [key.to_s, value] }
      else preview
      end
    end
  end

  # Path aliases, old links on a code's custom domain that open the code: +client.aliases+.
  class Aliases < Resource
    def list(code_id)
      perform("GET", "/codes/#{segment(code_id)}/aliases", Parse.list(PathAlias))
    end

    # Makes +path+ (such as +"/r/abc"+, or a whole old link) on the code's custom domain open the code.
    def add(code_id, path:)
      # Adding an alias the code already has answers 200 with it, so a retry is safe
      perform("POST", "/codes/#{segment(code_id)}/aliases", Parse.data(PathAlias), body: { path: }, retry_safe: true)
    end

    def delete(code_id, alias_id)
      perform("DELETE", "/codes/#{segment(code_id)}/aliases/#{segment(alias_id)}", Parse.data(Deleted))
    end
  end

  # Conversion tracking (Business): +client.conversions+.
  class Conversions < Resource
    # Reports a conversion (+POST /conversions+) by the scan's +sid+, or by the code's id as +code+.
    #
    # With your own +id+ (an order id), a repeat is ignored and answered with +duplicate: true+, so
    # the call is retried on a server error. The key is sent when the client has one; a call with
    # only a +sid+ works without.
    #
    # +value+ is a number or a String with up to 2 decimals ("19.99"); a BigDecimal (a Rails
    # decimal column) is sent as its digits.
    def create(sid: nil, code: nil, name: nil, value: nil, currency: nil, id: nil, metadata: nil)
      value = value.to_s("F") if defined?(BigDecimal) && value.is_a?(BigDecimal)
      body = { sid:, code:, name:, value:, currency:, id:, metadata: }.compact
      perform("POST", "/conversions", Parse.body(Conversion), body:, auth: :optional, retry_safe: !id.nil?)
    end
  end

  # REST hooks, event subscriptions: +client.hooks+.
  class Hooks < Resource
    def list
      perform("GET", "/hooks", Parse.list(Hook))
    end

    # Subscribes +target_url+ to +events+ (such as +["scan.created"]+). The answer's +secret+ signs
    # the deliveries and is shown only once.
    def create(target_url:, events:)
      events = Array(events)
      raise ArgumentError, "a hook needs at least one event" if events.empty?

      perform("POST", "/hooks", Parse.body(CreatedHook), body: { target_url:, events: })
    end

    def get(id)
      perform("GET", "/hooks/#{segment(id)}", Parse.data(Hook))
    end

    def delete(id)
      perform("DELETE", "/hooks/#{segment(id)}", Parse.nothing)
    end

    # Sample payloads of +event+, shaped like real deliveries (+GET /hooks/sample+).
    def samples(event)
      perform("GET", "/hooks/sample", Parse.array(WebhookEvent), query: { event: })
    end

    # Sample payloads for a named Zapier or Make trigger.
    def trigger_samples(trigger)
      perform("GET", "/hooks/triggers/#{segment(trigger)}", Parse.array(WebhookEvent))
    end

    # Subscribes +target_url+ to one named trigger. The answer's +secret+ is shown only once.
    def subscribe_trigger(trigger, target_url:)
      perform("POST", "/hooks/triggers/#{segment(trigger)}", Parse.body(CreatedHook), body: { target_url: })
    end

    def unsubscribe_trigger(trigger, id)
      perform("DELETE", "/hooks/triggers/#{segment(trigger)}/#{segment(id)}", Parse.nothing)
    end
  end

  # Zapier and Make actions: +client.actions+.
  class Actions < Resource
    def run(action, body)
      raise ArgumentError, "an action needs a body" unless body.is_a?(Hash)

      perform("POST", "/actions/#{segment(action)}", Parse.data_json, body:)
    end
  end

  # Saved themes: +client.themes+.
  class Themes < Resource
    def list
      perform("GET", "/themes", Parse.list(Theme))
    end

    def get(id)
      perform("GET", "/themes/#{segment(id)}", Parse.data(Theme))
    end

    def brand_kit
      perform("GET", "/brand-kit", Parse.data(BrandKit))
    end
  end

  # Barcodes: images (no key needed) and saved barcodes: +client.barcodes+.
  class Barcodes < Resource
    # A barcode image, no key needed: +GET /barcode+, or +POST /barcode+ with +method: :post+,
    # which keeps +data+ out of URLs and logs (and isn't cached).
    def render(
      format:, data:, type: nil, fg: nil, bg: nil, scale: nil, height: nil, quiet_zone: nil, text: nil, rotate: nil,
      method: :get
    )
      values = { format:, data:, type:, fg:, bg:, scale:, height:, quietZone: quiet_zone, text:, rotate: }.compact
      case method.to_s.downcase
      when "get" then perform("GET", "/barcode", Parse.image, query: values, auth: :none)
      when "post" then perform("POST", "/barcode", Parse.image, body: values, auth: :none, retry_safe: true)
      else raise ArgumentError, "method must be :get or :post"
      end
    end

    # One page of saved barcodes. +status+ is "active" (the default) or "trash".
    def list(status: nil, q: nil, format: nil, folder_id: nil, limit: nil, offset: nil)
      query = { status:, q:, format:, folderId: folder_id, limit:, offset: }
      perform("GET", "/barcodes", Parse.page(Barcode), query:)
    end

    # Every saved barcode, page by page: an Enumerator without a block.
    def each(status: nil, q: nil, format: nil, folder_id: nil, page_size: 100, &block)
      barcodes = paginate { |offset| list(status:, q:, format:, folder_id:, limit: page_size, offset:) }
      block ? barcodes.each(&block) : barcodes
    end

    # Saves a barcode. +options+ (how it's drawn) takes the API's keys or snake_case ones
    # (+show_text:+, +bar_height_mm:+, +quiet_zone:+).
    def create(format:, value:, title: OMIT, options: OMIT, folder_id: OMIT)
      body = fields(format:, value:, title:, options: options_of(options), folderId: folder_id)
      perform("POST", "/barcodes", Parse.data(Barcode), body:)
    end

    def get(id)
      perform("GET", "/barcodes/#{segment(id)}", Parse.data(Barcode))
    end

    # Changes a saved barcode: only the fields you pass are sent. +options+ replaces the saved ones.
    def update(id, title: OMIT, format: OMIT, value: OMIT, options: OMIT, folder_id: OMIT)
      body = fields(title:, format:, value:, options: options_of(options), folderId: folder_id)
      raise ArgumentError, "update needs at least one field to change" if body.empty?

      perform("PATCH", "/barcodes/#{segment(id)}", Parse.data(Barcode), body:)
    end

    # Moves a saved barcode to the trash.
    def delete(id)
      perform("DELETE", "/barcodes/#{segment(id)}", Parse.data(Deleted))
    end

    # A saved barcode's image (+GET /barcodes/{id}/image+).
    def image(id, type: nil, scale: nil)
      perform("GET", "/barcodes/#{segment(id)}/image", Parse.image, query: { type:, scale: })
    end

    private

    def options_of(options)
      case options
      when Model then options.raw
      when Hash then options.to_h { |key, value| [Style.camel(key), value] }
      else options
      end
    end
  end

  # Community frames, themes, templates, collections and kits, no key needed: +client.community+.
  class Community < Resource
    def list(type: nil, q: nil, tag: nil, limit: nil, offset: nil)
      query = { type:, q:, tag:, limit:, offset: }
      perform("GET", "/community/items", Parse.page(CommunityItem), query:, auth: :none)
    end

    # Every item, page by page: an Enumerator without a block.
    def each(type: nil, q: nil, tag: nil, page_size: 50, &block)
      items = paginate { |offset| list(type:, q:, tag:, limit: page_size, offset:) }
      block ? items.each(&block) : items
    end

    # One item, such as "frame:wifi-card". Render a frame or theme with +client.render(…, item: id)+.
    def get(id)
      perform("GET", "/community/items/#{segment(id)}", Parse.data(CommunityItemDetail), auth: :none)
    end
  end

  # AI QR art: +client.art+. Each image uses one credit of the workspace's monthly allowance.
  class Art < Resource
    # Art can take over a minute: each attempt gets at least this many seconds.
    TIMEOUT = 90

    # Paints a QR code into AI artwork (+POST /art+); +result.data.image_url+ is a PNG data URL.
    # Send +text+ (what the code encodes) or +code+ (the id of one of your dynamic codes).
    def create(
      text: nil, code: nil, prompt: nil, negative_prompt: nil, visibility: nil, creativity: nil, seed: nil,
      reference: nil, mode: nil, style: nil, photo: nil
    )
      body = art_body(text:, code:, prompt:, negativePrompt: negative_prompt, visibility:, creativity:, seed:,
                      reference:, mode:, style:, photo:)
      # A failed art call uses no credit, so a 5xx can be retried
      perform("POST", "/art", Parse.body(ArtResult), body:, retry_safe: true, timeout: TIMEOUT)
    end

    # The same artwork as +create+, as PNG bytes (+POST /art?format=png+).
    def create_png(
      text: nil, code: nil, prompt: nil, negative_prompt: nil, visibility: nil, creativity: nil, seed: nil,
      reference: nil, mode: nil, style: nil, photo: nil
    )
      body = art_body(text:, code:, prompt:, negativePrompt: negative_prompt, visibility:, creativity:, seed:,
                      reference:, mode:, style:, photo:)
      perform(
        "POST", "/art", Parse.image,
        query: { format: "png" }, body:, retry_safe: true, timeout: TIMEOUT
      )
    end

    private

    def art_body(**values)
      raise ArgumentError, "art needs text: or code:" if values[:text].nil? && values[:code].nil?

      values.compact
    end
  end
end
