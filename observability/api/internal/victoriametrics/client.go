package victoriametrics

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"time"
)

type Client struct {
	baseURL    string
	httpClient *http.Client
}

func New(baseURL string, timeout time.Duration) *Client {
	return &Client{
		baseURL: baseURL,
		httpClient: &http.Client{
			Timeout: timeout,
		},
	}
}

// Query instant query at current time
func (c *Client) Query(ctx context.Context, query string) (*QueryResponse, error) {
	params := url.Values{}
	params.Set("query", query)
	return c.doRequest(ctx, "/api/v1/query", params)
}

// QueryRange query over time range
func (c *Client) QueryRange(ctx context.Context, query string, start, end time.Time, step time.Duration) (*QueryResponse, error) {
	params := url.Values{}
	params.Set("query", query)
	params.Set("start", fmt.Sprintf("%d", start.Unix()))
	params.Set("end", fmt.Sprintf("%d", end.Unix()))
	params.Set("step", step.String())
	return c.doRequest(ctx, "/api/v1/query_range", params)
}

// Series returns series matching label matchers
func (c *Client) Series(ctx context.Context, matchers []string, start, end time.Time) (*SeriesResponse, error) {
	params := url.Values{}
	for _, m := range matchers {
		params.Add("match[]", m)
	}
	params.Set("start", fmt.Sprintf("%d", start.Unix()))
	params.Set("end", fmt.Sprintf("%d", end.Unix()))
	return c.doSeriesRequest(ctx, params)
}

// LabelValues returns label values for a label name
func (c *Client) LabelValues(ctx context.Context, label string) (*LabelValuesResponse, error) {
	path := fmt.Sprintf("/api/v1/label/%s/values", url.PathEscape(label))
	return c.doLabelValuesRequest(ctx, path)
}

type QueryResponse struct {
	Status string      `json:"status"`
	Data   QueryData   `json:"data"`
	Error  string      `json:"error,omitempty"`
}

type QueryData struct {
	ResultType string        `json:"resultType"`
	Result     []Sample      `json:"result"`
}

type Sample struct {
	Metric map[string]string `json:"metric"`
	Value  []interface{}     `json:"value"`
	Values [][]interface{}   `json:"values,omitempty"`
}

type SeriesResponse struct {
	Status string              `json:"status"`
	Data   []map[string]string `json:"data"`
}

type LabelValuesResponse struct {
	Status string   `json:"status"`
	Data   []string `json:"data"`
}

func (c *Client) doRequest(ctx context.Context, path string, params url.Values) (*QueryResponse, error) {
	reqURL := c.baseURL + path + "?" + params.Encode()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, reqURL, nil)
	if err != nil {
		return nil, err
	}

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, err
	}

	var respObj QueryResponse
	if err := json.Unmarshal(body, &respObj); err != nil {
		return nil, err
	}

	if respObj.Status != "success" {
		return nil, fmt.Errorf("VictoriaMetrics error: %s", respObj.Error)
	}

	return &respObj, nil
}

func (c *Client) doSeriesRequest(ctx context.Context, params url.Values) (*SeriesResponse, error) {
	reqURL := c.baseURL + "/api/v1/series?" + params.Encode()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, reqURL, nil)
	if err != nil {
		return nil, err
	}

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, err
	}

	var respObj SeriesResponse
	if err := json.Unmarshal(body, &respObj); err != nil {
		return nil, err
	}

	if respObj.Status != "success" {
		return nil, fmt.Errorf("VictoriaMetrics series error")
	}

	return &respObj, nil
}

func (c *Client) doLabelValuesRequest(ctx context.Context, path string) (*LabelValuesResponse, error) {
	reqURL := c.baseURL + path
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, reqURL, nil)
	if err != nil {
		return nil, err
	}

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, err
	}

	var respObj LabelValuesResponse
	if err := json.Unmarshal(body, &respObj); err != nil {
		return nil, err
	}

	if respObj.Status != "success" {
		return nil, fmt.Errorf("VictoriaMetrics label values error")
	}

	return &respObj, nil
}